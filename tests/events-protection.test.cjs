const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
function load(file, mocks = {}) {
  const filename = path.join(root, file);
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  const original = mod.require.bind(mod);
  mod.require = (id) => Object.hasOwn(mocks, id) ? mocks[id] : original(id);
  mod._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, filename);
  return mod.exports;
}

const state = load("lib/protection/state.ts");
const { createProtectionCoordinator } = load("lib/protection/coordinator.ts", { "@/lib/protection/state": state });
const eventProtection = load("lib/protection/eventsAdapter.ts");
const policy = load("lib/protection/policy.ts");
const client = load("lib/admin/civicObjectClient.ts");

function fixture() {
  const coordinator = createProtectionCoordinator();
  const adapter = new eventProtection.EventsProtectionAdapter(coordinator, "events:city:edit:id");
  adapter.activate();
  const metadata = eventProtection.eventMetadataKey({
    name: "Original", slug: "original", eventType: "", description: "",
    startDate: "", endDate: "", tags: "", thumbnail360Url: "",
  });
  const eras = eventProtection.eventEraKey({ selected: ["manual"], automatic: ["auto"] });
  const relationships = eventProtection.eventRelationshipsKey([]);
  adapter.initialize("metadata", metadata);
  adapter.initialize("eras", eras);
  adapter.initialize("relationships", relationships);
  return { coordinator, adapter, metadata, eras, relationships };
}
function domain(coordinator, key) {
  return coordinator.getSnapshot().domains.find((entry) => entry.domainKey === key).state;
}
function fakeReact() {
  const states = [];
  const effects = [];
  let cursor = 0;
  return {
    begin() { cursor = 0; },
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = typeof initial === "function" ? initial() : initial;
      return [states[index], (value) => { states[index] = value; }];
    },
    useRef(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = { current: initial };
      return states[index];
    },
    useEffect(effect, dependencies) {
      const index = cursor++;
      if (!effects[index] || dependencies.some((value, i) => value !== effects[index][i])) {
        effects[index] = dependencies;
        effect();
      }
    },
  };
}
function find(node, predicate) {
  if (!node || typeof node !== "object") return undefined;
  if (predicate(node)) return node;
  for (const child of [].concat(node.props?.children || [])) {
    const result = find(child, predicate);
    if (result) return result;
  }
}

test("Event domain baselines, manual and automatic eras and graph changes are independent", () => {
  const { coordinator, adapter, metadata, eras, relationships } = fixture();
  const alteredEra = eventProtection.eventEraKey({ selected: ["manual"], automatic: ["other"] });
  adapter.update("eras", alteredEra);
  assert.equal(domain(coordinator, "eras").dirty, true);
  assert.equal(domain(coordinator, "metadata").dirty, false);
  adapter.update("eras", eras);
  assert.equal(domain(coordinator, "eras").status, "clean");
  const alteredGraph = eventProtection.eventRelationshipsKey([{ from_type: "event", from_id: null, to_type: "story", to_id: "s" }]);
  adapter.update("relationships", alteredGraph);
  adapter.update("metadata", `${metadata} changed`);
  adapter.begin("metadata");
  adapter.confirmDraft("metadata", `${metadata} changed`);
  assert.equal(domain(coordinator, "relationships").dirty, true);
  assert.equal(coordinator.getSnapshot().status, "partially-saved");
  adapter.begin("relationships");
  adapter.fail("relationships", false);
  assert.equal(coordinator.getSnapshot().isPartiallySaved, true);
  assert.equal(domain(coordinator, "relationships").dirty, true);
  adapter.update("relationships", relationships);
  assert.equal(domain(coordinator, "relationships").status, "clean");
  adapter.deactivate();
  assert.equal(coordinator.getSnapshot().domains.length, 0);
});

test("Event metadata tracks each editable field and reverts independently", () => {
  const { coordinator, adapter } = fixture();
  const baseline = {
    name: "Original", slug: "original", eventType: "", description: "",
    startDate: "", endDate: "", tags: "", thumbnail360Url: "",
  };
  for (const field of Object.keys(baseline)) {
    adapter.update("metadata", eventProtection.eventMetadataKey({ ...baseline, [field]: "changed" }));
    assert.equal(domain(coordinator, "metadata").dirty, true, field);
    adapter.update("metadata", eventProtection.eventMetadataKey(baseline));
    assert.equal(domain(coordinator, "metadata").status, "clean", field);
  }
  adapter.deactivate();
});

test("native date controls forward browser badInput and unconfirmed invalid input stays dirty after save", () => {
  const component = load("components/events/EventDatesForm.tsx").default;
  const received = [];
  const tree = component({
    startDate: "", endDate: "", setStartDate: (...args) => received.push(args),
    setEndDate: (...args) => received.push(args),
  });
  const input = find(tree, (node) => node.type === "input");
  assert.equal(input.props.type, "date");
  input.props.onChange({ target: { value: "", validity: { badInput: true } } });
  assert.deepEqual(received, [["", true]]);
  const { coordinator, adapter } = fixture();
  const baseline = {
    name: "Original", slug: "original", eventType: "", description: "",
    startDate: "", endDate: "", tags: "", thumbnail360Url: "",
    startDateBadInput: false, endDateBadInput: false,
  };
  adapter.update("metadata", eventProtection.eventMetadataKey({ ...baseline, startDateBadInput: true }));
  adapter.begin("metadata");
  adapter.confirmDraft("metadata", eventProtection.eventMetadataKey(baseline));
  assert.equal(domain(coordinator, "metadata").dirty, true);
  adapter.update("metadata", eventProtection.eventMetadataKey(baseline));
  assert.equal(domain(coordinator, "metadata").status, "saved");
  adapter.deactivate();
});

test("Event confirmed relationship writes leave metadata dirty; unknown writes remain partial and block retry", () => {
  const { coordinator, adapter, metadata, eras } = fixture();
  adapter.update("metadata", `${metadata} changed`);
  adapter.update("eras", `${eras} changed`);
  adapter.begin("eras");
  adapter.confirmDraft("eras", `${eras} changed`);
  assert.equal(domain(coordinator, "metadata").dirty, true);
  adapter.update("relationships", "changed relationships");
  adapter.begin("relationships");
  adapter.confirmDraft("relationships", "changed relationships");
  assert.equal(domain(coordinator, "metadata").dirty, true);
  adapter.begin("lifecycle");
  adapter.confirm("lifecycle");
  assert.equal(domain(coordinator, "metadata").dirty, true);
  adapter.begin("relationships");
  adapter.fail("relationships", true);
  assert.equal(domain(coordinator, "relationships").status, "unconfirmed");
  assert.equal(coordinator.getSnapshot().isPartiallySaved, true);
  assert.equal(coordinator.getSnapshot().status, "unconfirmed");
  assert.equal(adapter.canStart(), false);
  const evaluation = policy.createNavigationGuard(coordinator).evaluate({ source: "cancel", kind: "in-app" });
  assert.equal(evaluation.decision, "warn");
  assert.deepEqual(evaluation.prompt.choices.map((choice) => choice.id), ["stay", "leave"]);
  adapter.deactivate();
});

test("Event edit preserves partial state across metadata, lifecycle and ambiguous graph replacement", async (t) => {
  const { coordinator, adapter } = fixture();
  adapter.deactivate();
  adapter.activate();
  const react = fakeReact();
  const writes = [];
  const navigations = [];
  const actions = { status: "pending", isPublished: false, canEdit: true, canApprove: true, canHide: true, canRestore: true };
  const event = { id: "id", name: "Event", slug: "event" };
  const eraList = [{ id: "old", start_year: 1900, end_year: 1949 }, { id: "new", start_year: 1950, end_year: 2000 }];
  const stubs = {};
  for (const name of ["EventBasicsForm", "EventDatesForm", "EventErasForm", "EventMetadataForm", "RelationshipSelector", "CivicLifecycleControls"]) {
    stubs[name] = function Stub() {};
  }
  const hook = load("hooks/useCivicObjectMutation.ts", {
    react,
    "next/navigation": { useRouter: () => ({ push: (target) => navigations.push(target) }) },
    "@/lib/admin/civicObjectClient": {
      ...client,
      civicRequest: async (_url, init) => {
        if (!init) return { actions };
        writes.push(init.method === "PATCH" ? "metadata" : "lifecycle");
        return { result: { eventId: "id", auditId: "audit" } };
      },
    },
  });
  const previousConfirm = global.confirm;
  global.confirm = () => true;
  t.after(() => { global.confirm = previousConfirm; });
  const mocks = {
    react,
    "next/navigation": { useRouter: () => ({ push: (target) => navigations.push(target) }) },
    "@/lib/supabase/client": { createBrowserClient: () => ({}) },
    "@/hooks/useCivicObjectMutation": hook,
    "@/hooks/useLoadEvent": { useLoadEvent: () => {
      const [name, setName] = react.useState("Event");
      const [startDate, setStartDate] = react.useState("1920-01-01");
      const [selectedEraIds, setSelectedEraIds] = react.useState(["old"]);
      const [existingRelationships, setExistingRelationships] = react.useState([]);
      return {
        loading: false, event, name, setName, slug: "event", setSlug() {},
        eventType: "", setEventType() {}, description: "", setDescription() {},
        startDate, setStartDate, endDate: "", setEndDate() {}, tags: "", setTags() {},
        thumbnail360Url: "", setThumbnail360Url() {}, eras: eraList, selectedEraIds,
        setSelectedEraIds, entities: [], artifacts: [], stories: [], existingRelationships,
        setExistingRelationships, relationshipsLoaded: true, relationshipsError: null,
      };
    } },
    "@/lib/protection/eventsAdapter": eventProtection,
    "@/components/admin/protection/EventsProtection": {
      EventsProtectionBoundary: function Boundary() {},
      useEventNavigation: () => (source) =>
        policy.createNavigationGuard(coordinator).evaluate({ source, kind: "in-app" }).decision === "allow",
      useEventProtection: () => ({
        adapter, initialize: (domain, value) => adapter.initialize(domain, value),
        ready: true, saving: coordinator.getSnapshot().hasSaving,
        unconfirmed: coordinator.getSnapshot().hasUnconfirmed, abandoned: false,
      }),
    },
    "@/lib/admin/civicObjectClient": {
      ...client,
      saveCivicLinks: async (_supabase, _table, _source, _target, _id, targets) => {
        writes.push(["eras", targets]);
      },
      saveCivicRelationships: async () => { writes.push("graph"); throw new Error("response lost"); },
    },
  };
  for (const [name, component] of Object.entries(stubs)) {
    const folder = name === "RelationshipSelector" ? "relationships" : name === "CivicLifecycleControls" ? "admin" : "events";
    mocks[`@/components/${folder}/${name}`] = { __esModule: true, default: component };
  }
  const page = load("app/[citySlug]/events/[eventSlug]/edit/page.tsx", mocks).default;
  function render() {
    react.begin();
    const wrapper = page({ params: { citySlug: "city", eventSlug: "event" } });
    const form = wrapper.props.children;
    return form.type(form.props);
  }
  render();
  await new Promise((resolve) => setImmediate(resolve));
  let tree = render();
  find(tree, (node) => node.type === stubs.EventBasicsForm).props.setName("Changed");
  find(tree, (node) => node.type === stubs.EventDatesForm).props.setStartDate("1980-01-01");
  find(tree, (node) => node.type === stubs.RelationshipSelector).props.onChange([
    { from_type: "event", from_id: "id", to_type: "story", to_id: "story" },
  ]);
  tree = render();
  assert.equal(domain(coordinator, "eras").dirty, true);
  for (const action of ["approve", "hide", "restore"]) {
    find(tree, (node) => node.type === stubs.CivicLifecycleControls).props.transition(action);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(domain(coordinator, "metadata").dirty, true, action);
    assert.equal(domain(coordinator, "relationships").dirty, true, action);
    tree = render();
  }
  tree = render();
  await find(tree, (node) => node.type === "button" && node.props.children === "Save Metadata").props.onClick();
  assert.equal(domain(coordinator, "metadata").status, "saved");
  assert.equal(coordinator.getSnapshot().isPartiallySaved, true);
  assert.deepEqual(navigations, []);
  tree = render();
  await find(tree, (node) => node.type === "button" && node.props.children === "Save Relationships").props.onClick();
  assert.deepEqual(writes, ["lifecycle", "lifecycle", "lifecycle", "metadata", ["eras", ["old", "new"]], "graph"]);
  assert.equal(domain(coordinator, "eras").status, "saved");
  assert.equal(domain(coordinator, "relationships").status, "unconfirmed");
  assert.equal(coordinator.getSnapshot().isPartiallySaved, true);
  tree = render();
  const retry = find(tree, (node) => node.type === "button" && node.props.children === "Save Relationships");
  assert.equal(retry.props.disabled, true);
  await retry.props.onClick();
  assert.equal(writes.length, 6);
  adapter.deactivate();
});

test("Event create confirms metadata and Era links before ambiguous graph failure and does not retry", async () => {
  const { coordinator, adapter } = fixture();
  adapter.deactivate();
  adapter.activate();
  const react = fakeReact();
  const requests = [];
  const writes = [];
  const stubs = {};
  for (const name of ["EventBasicsForm", "EventDatesForm", "EventErasForm", "EventMetadataForm", "RelationshipSelector"]) {
    stubs[name] = function Stub() {};
  }
  const hooks = load("hooks/useCivicObjectMutation.ts", {
    react,
    "next/navigation": { useRouter: () => ({ push() { throw new Error("unexpected redirect"); } }) },
    "@/lib/admin/civicObjectClient": {
      ...client,
      civicRequest: async () => { requests.push("create"); return { result: { eventId: "id", auditId: "audit" } }; },
    },
  });
  const supabase = {
    from(table) {
      return {
        select() { return this; }, eq() { return this; },
        async single() { return { data: table === "cities" ? { id: "city" } : null }; },
        async order() { return { data: [] }; },
      };
    },
  };
  const mocks = {
    react,
    "next/navigation": { useRouter: () => ({ push() { throw new Error("unexpected redirect"); } }) },
    "@/lib/supabase/client": { createBrowserClient: () => supabase },
    "@/hooks/useCivicObjectMutation": hooks,
    "@/lib/protection/eventsAdapter": eventProtection,
    "@/components/admin/protection/EventsProtection": {
      EventsProtectionBoundary: function Boundary() {},
      useEventNavigation: () => () => true,
      useEventProtection: () => ({
        adapter, initialize: (domain, value) => adapter.initialize(domain, value),
        ready: true, saving: false, unconfirmed: false, abandoned: false,
      }),
    },
    "@/lib/admin/civicObjectClient": {
      ...client,
      saveCivicLinks: async () => { writes.push("eras"); },
      saveCivicRelationships: async () => { writes.push("graph"); throw new Error("response lost"); },
    },
  };
  for (const [name, component] of Object.entries(stubs)) {
    mocks[`@/components/${name === "RelationshipSelector" ? "relationships" : "events"}/${name}`] = {
      __esModule: true, default: component,
    };
  }
  const page = load("app/[citySlug]/events/create/page.tsx", mocks).default;
  function render() {
    react.begin();
    const wrapper = page({ params: { citySlug: "city" } });
    const form = wrapper.props.children;
    return form.type(form.props);
  }
  render();
  await new Promise((resolve) => setImmediate(resolve));
  let tree = render();
  find(tree, (node) => node.type === stubs.EventBasicsForm).props.setName("Event");
  find(tree, (node) => node.type === stubs.EventErasForm).props.setSelectedEraIds(["era"]);
  find(tree, (node) => node.type === stubs.RelationshipSelector).props.onChange([
    { from_type: "event", from_id: null, to_type: "story", to_id: "story" },
  ]);
  tree = render();
  await find(tree, (node) => node.type === "button" && node.props.children === "Create Event").props.onClick();
  assert.deepEqual(requests, ["create"]);
  assert.deepEqual(writes, ["eras", "graph"]);
  assert.equal(domain(coordinator, "metadata").status, "saved");
  assert.equal(domain(coordinator, "eras").status, "saved");
  assert.equal(domain(coordinator, "relationships").status, "unconfirmed");
  assert.equal(coordinator.getSnapshot().isPartiallySaved, true);
  tree = render();
  await find(tree, (node) => node.type === "button" && node.props.children === "Retry Relationships").props.onClick();
  assert.deepEqual(requests, ["create"]);
  assert.deepEqual(writes, ["eras", "graph"]);
  adapter.deactivate();
});
