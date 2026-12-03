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
const protection = load("lib/protection/artifactsAdapter.ts", { "@/lib/protection/eventsAdapter": eventProtection });
const policy = load("lib/protection/policy.ts");
const client = load("lib/admin/civicObjectClient.ts");

function fixture() {
  const coordinator = createProtectionCoordinator();
  const adapter = new protection.ArtifactsProtectionAdapter(coordinator, "artifacts:city:edit:id");
  adapter.activate();
  const metadata = { title: "Original", slug: "original", description: "", artifactType: "", year: null, yearBadInput: false, tags: "" };
  const media = { heroImageUrl: "", hero360Url: "", mediaUrls: [] };
  adapter.initialize("metadata", protection.artifactMetadataKey(metadata));
  adapter.initialize("media", protection.artifactMediaKey(media));
  adapter.initialize("relationships", protection.artifactRelationshipsKey([]));
  return { coordinator, adapter, metadata, media };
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
const rel = { from_type: "artifact", from_id: null, to_type: "story", to_id: "story" };

test("Artifact metadata, media and relationships track and revert independently", () => {
  const { coordinator, adapter, metadata, media } = fixture();
  for (const patch of [{ heroImageUrl: "image" }, { hero360Url: "360" }, { mediaUrls: ["one"] }]) {
    adapter.update("media", protection.artifactMediaKey({ ...media, ...patch }));
    assert.equal(domain(coordinator, "media").dirty, true);
    assert.equal(domain(coordinator, "metadata").dirty, false);
    adapter.update("media", protection.artifactMediaKey(media));
    assert.equal(domain(coordinator, "media").status, "clean");
  }
  adapter.update("metadata", protection.artifactMetadataKey({ ...metadata, yearBadInput: true }));
  adapter.update("relationships", protection.artifactRelationshipsKey([rel]));
  adapter.begin("relationships");
  adapter.confirmDraft("relationships", protection.artifactRelationshipsKey([rel]));
  assert.equal(domain(coordinator, "metadata").dirty, true);
  assert.equal(coordinator.getSnapshot().isPartiallySaved, true);
  adapter.begin("metadata");
  adapter.confirmDraft("metadata", protection.artifactMetadataKey(metadata));
  assert.equal(domain(coordinator, "metadata").dirty, true);
  adapter.update("metadata", protection.artifactMetadataKey(metadata));
  assert.equal(domain(coordinator, "metadata").status, "saved");
  const nonFinite = { ...metadata, year: Infinity };
  adapter.update("metadata", protection.artifactMetadataKey(nonFinite));
  adapter.begin("metadata");
  adapter.confirmDraft("metadata", protection.artifactSubmittedMetadataKey(nonFinite));
  assert.equal(domain(coordinator, "metadata").dirty, true);
  adapter.deactivate();
  assert.equal(coordinator.getSnapshot().domains.length, 0);
});

test("Artifact unknown relationships remain partial and block retry without erasing media", () => {
  const { coordinator, adapter, media } = fixture();
  adapter.update("media", protection.artifactMediaKey({ ...media, mediaUrls: ["photo"] }));
  adapter.update("relationships", protection.artifactRelationshipsKey([rel]));
  adapter.begin("metadata");
  adapter.confirmDraft("metadata", protection.artifactMetadataKey({ title: "Original", slug: "original", description: "", artifactType: "", year: null, yearBadInput: false, tags: "" }));
  adapter.begin("relationships");
  adapter.fail("relationships", true);
  assert.equal(domain(coordinator, "media").dirty, true);
  assert.equal(coordinator.getSnapshot().isPartiallySaved, true);
  assert.equal(coordinator.getSnapshot().status, "unconfirmed");
  assert.equal(adapter.canStart(), false);
  const result = policy.createNavigationGuard(coordinator).evaluate({ source: "cancel", kind: "in-app" });
  assert.equal(result.decision, "warn");
  assert.deepEqual(result.prompt.choices.map((choice) => choice.id), ["stay", "leave"]);
  adapter.deactivate();
});

test("combined Artifact save retains both drafts on definitive or unconfirmed failures", async () => {
  for (const unknown of [false, true]) {
    const { coordinator, adapter, metadata, media } = fixture();
    const changedMetadata = protection.artifactMetadataKey({ ...metadata, title: "Changed" });
    const changedMedia = protection.artifactMediaKey({ ...media, heroImageUrl: "image" });
    adapter.update("metadata", changedMetadata);
    adapter.update("media", changedMedia);
    const react = fakeReact();
    const hook = load("hooks/useCivicObjectMutation.ts", {
      react,
      "next/navigation": { useRouter: () => ({ push() { throw new Error("unexpected redirect"); } }) },
      "@/lib/admin/civicObjectClient": {
        ...client,
        civicRequest: async (_url, init) => {
          if (init) throw new client.CivicRequestError("rejected", unknown);
          return { actions: { status: "pending", isPublished: false, canEdit: true, canApprove: false, canHide: false, canRestore: false } };
        },
      },
    });
    react.begin();
    hook.useCivicEdit("artifact", "id", "city", "artifacts");
    await new Promise((resolve) => setImmediate(resolve));
    react.begin();
    const edit = hook.useCivicEdit("artifact", "id", "city", "artifacts");
    await edit.save({ title: "Changed", hero_image_url: "image" }, undefined, {
      onStart: () => { adapter.begin("metadata"); adapter.begin("media"); },
      onConfirmed: () => { adapter.confirmDraft("metadata", changedMetadata); adapter.confirmDraft("media", changedMedia); },
      onFailure: (uncertain) => { adapter.fail("metadata", uncertain); adapter.fail("media", uncertain); },
      navigate: () => { throw new Error("unexpected redirect"); },
    });
    for (const key of ["metadata", "media"]) {
      assert.equal(domain(coordinator, key).status, unknown ? "unconfirmed" : "failed");
      assert.equal(domain(coordinator, key).dirty, true);
    }
    assert.equal(adapter.canStart(), !unknown);
    adapter.deactivate();
  }
});

test("Artifact create confirms combined save before ambiguous relationship failure and does not retry", async () => {
  const { coordinator, adapter } = fixture();
  adapter.deactivate();
  adapter.activate();
  const react = fakeReact();
  const requests = [];
  const writes = [];
  const relationshipSelector = function RelationshipSelector() {};
  const hook = load("hooks/useCivicObjectMutation.ts", {
    react,
    "next/navigation": { useRouter: () => ({ push() { throw new Error("unexpected redirect"); } }) },
    "@/lib/admin/civicObjectClient": {
      ...client,
      civicRequest: async (_url, init) => {
        requests.push(JSON.parse(init.body));
        return { result: { artifactId: "id", auditId: "audit" } };
      },
    },
  });
  const supabase = { from(table) { return {
    select() { return this; }, eq() { return this; },
    async single() { return { data: table === "cities" ? { id: "city" } : null }; },
    async order() { return { data: [] }; },
  }; } };
  const mocks = {
    react,
    "next/navigation": { useRouter: () => ({ push() { throw new Error("unexpected redirect"); } }) },
    "@/lib/supabase/client": { createBrowserClient: () => supabase },
    "@/hooks/useCivicObjectMutation": hook,
    "@/lib/protection/artifactsAdapter": protection,
    "@/components/admin/protection/ArtifactsProtection": {
      ArtifactsProtectionBoundary: function Boundary() {},
      useArtifactNavigation: () => () => true,
      useArtifactProtection: () => ({
        adapter, initialize: (domain, value) => adapter.initialize(domain, value),
        ready: true, saving: false, unconfirmed: false, abandoned: false,
      }),
    },
    "@/components/relationships/RelationshipSelector": { __esModule: true, default: relationshipSelector },
    "@/lib/admin/civicObjectClient": {
      ...client,
      saveCivicRelationships: async () => { writes.push("graph"); throw new Error("response lost"); },
    },
  };
  const page = load("app/[citySlug]/artifacts/create/page.tsx", mocks).default;
  function render() {
    react.begin();
    const wrapper = page({ params: { citySlug: "city" } });
    const form = wrapper.props.children;
    return form.type(form.props);
  }
  render();
  await new Promise((resolve) => setImmediate(resolve));
  let tree = render();
  find(tree, (node) => node.type === "input" && node.props.placeholder === "Title").props.onChange({ target: { value: "Artifact" } });
  find(tree, (node) => node.type === "input" && node.props.placeholder === "Artifact Type").props.onChange({ target: { value: "photo" } });
  find(tree, (node) => node.type === "input" && node.props.placeholder === "Hero Image URL").props.onChange({ target: { value: "image" } });
  find(tree, (node) => node.type === relationshipSelector).props.onChange([rel]);
  tree = render();
  await find(tree, (node) => node.type === "button" && node.props.children === "Create Artifact").props.onClick();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].hero_image_url, "image");
  assert.deepEqual(writes, ["graph"]);
  assert.equal(domain(coordinator, "metadata").status, "saved");
  assert.equal(domain(coordinator, "media").status, "saved");
  assert.equal(domain(coordinator, "relationships").status, "unconfirmed");
  assert.equal(coordinator.getSnapshot().isPartiallySaved, true);
  tree = render();
  await find(tree, (node) => node.type === "button" && node.props.children === "Retry Relationships").props.onClick();
  assert.equal(requests.length, 1);
  assert.deepEqual(writes, ["graph"]);
  adapter.deactivate();
});

for (const graphFails of [false, true]) test(`Artifact edit ${graphFails ? "blocks ambiguous graph retry" : "saves graph separately and confirms metadata and media together"}`, async (t) => {
  const { coordinator, adapter } = fixture();
  adapter.deactivate();
  adapter.activate();
  const react = fakeReact();
  const writes = [];
  const routes = [];
  const relationshipSelector = function RelationshipSelector() {};
  const lifecycleControls = function Lifecycle() {};
  const actions = { status: "pending", isPublished: false, canEdit: true, canApprove: true, canHide: true, canRestore: true };
  const hook = load("hooks/useCivicObjectMutation.ts", {
    react,
    "next/navigation": { useRouter: () => ({ push: (target) => routes.push(target) }) },
    "@/lib/admin/civicObjectClient": {
      ...client,
      civicRequest: async (_url, init) => {
        if (!init) return { actions };
        writes.push(init.method === "PATCH" ? JSON.parse(init.body) : init.method);
        return { result: { artifactId: "id", auditId: "audit" } };
      },
    },
  });
  const previousConfirm = global.confirm;
  global.confirm = () => true;
  t.after(() => { global.confirm = previousConfirm; });
  const artifact = {
    id: "id", title: "Original", slug: "original", description: "",
    artifact_type: "photo", hero_image_url: "old-image", hero_360_url: "",
    media_urls: [], year: null, tags: [],
  };
  const supabase = { from(table) { return {
    select() { return this; }, eq() { return this; },
    async single() { return { data: table === "cities" ? { id: "city" } : artifact }; },
    async order() { return { data: [] }; },
    then(resolve) { return Promise.resolve({ data: [], error: null }).then(resolve); },
  }; } };
  const mocks = {
    react,
    "next/navigation": { useRouter: () => ({ push: (target) => routes.push(target) }) },
    "@/lib/supabase/client": { createBrowserClient: () => supabase },
    "@/hooks/useCivicObjectMutation": hook,
    "@/lib/protection/artifactsAdapter": protection,
    "@/components/admin/protection/ArtifactsProtection": {
      ArtifactsProtectionBoundary: function Boundary() {},
      useArtifactNavigation: () => (source) =>
        policy.createNavigationGuard(coordinator).evaluate({ source, kind: "in-app" }).decision === "allow",
      useArtifactProtection: () => ({
        adapter, initialize: (domain, value) => adapter.initialize(domain, value),
        ready: true, saving: coordinator.getSnapshot().hasSaving,
        unconfirmed: coordinator.getSnapshot().hasUnconfirmed, abandoned: false,
      }),
    },
    "@/components/relationships/RelationshipSelector": { __esModule: true, default: relationshipSelector },
    "@/components/admin/CivicLifecycleControls": { __esModule: true, default: lifecycleControls },
    "@/lib/admin/civicObjectClient": {
      ...client, saveCivicRelationships: async (_supabase, _type, _id, relationships) => {
        writes.push(relationships);
        if (graphFails) throw new Error("response lost");
      },
    },
  };
  const page = load("app/[citySlug]/artifacts/[artifactSlug]/edit/page.tsx", mocks).default;
  function render() {
    react.begin();
    const wrapper = page({ params: { citySlug: "city", artifactSlug: "original" } });
    const form = wrapper.props.children;
    return form.type(form.props);
  }
  render();
  await new Promise((resolve) => setImmediate(resolve));
  render();
  await new Promise((resolve) => setImmediate(resolve));
  let tree = render();
  find(tree, (node) => node.type === "input" && node.props.value === "Original").props.onChange({ target: { value: "Changed" } });
  find(tree, (node) => node.type === "input" && node.props.value === "old-image").props.onChange({ target: { value: "new-image" } });
  find(tree, (node) => node.type === relationshipSelector).props.onChange([rel]);
  tree = render();
  for (const action of ["approve", "hide", "restore"]) {
    find(tree, (node) => node.type === lifecycleControls).props.transition(action);
    await new Promise((resolve) => setImmediate(resolve));
    for (const key of ["metadata", "media", "relationships"]) assert.equal(domain(coordinator, key).dirty, true, action);
    tree = render();
  }
  await find(tree, (node) => node.type === "button" && node.props.children === "Save Relationships").props.onClick();
  if (graphFails) {
    assert.equal(domain(coordinator, "relationships").status, "unconfirmed");
    assert.equal(domain(coordinator, "metadata").dirty, true);
    assert.equal(domain(coordinator, "media").dirty, true);
    tree = render();
    const retry = find(tree, (node) => node.type === "button" && node.props.children === "Save Relationships");
    assert.equal(retry.props.disabled, true);
    await retry.props.onClick();
    assert.equal(writes.length, 4);
    assert.deepEqual(routes, []);
    adapter.deactivate();
    return;
  }
  assert.equal(domain(coordinator, "relationships").status, "saved");
  assert.equal(domain(coordinator, "metadata").dirty, true);
  assert.equal(domain(coordinator, "media").dirty, true);
  assert.equal(coordinator.getSnapshot().isPartiallySaved, true);
  tree = render();
  find(tree, (node) => node.type === "input" && node.props.type === "number").props.onChange({
    target: { value: "", validity: { badInput: true } },
  });
  tree = render();
  await find(tree, (node) => node.type === "button" && node.props.children === "Save Metadata").props.onClick();
  assert.equal(domain(coordinator, "metadata").dirty, true);
  assert.equal(domain(coordinator, "media").status, "saved");
  assert.equal(writes.at(-1).title, "Changed");
  assert.equal(writes.at(-1).hero_image_url, "new-image");
  assert.deepEqual(routes, []);
  tree = render();
  find(tree, (node) => node.type === "input" && node.props.type === "number").props.onChange({
    target: { value: "", validity: { badInput: false } },
  });
  tree = render();
  await find(tree, (node) => node.type === "button" && node.props.children === "Save Metadata").props.onClick();
  assert.equal(domain(coordinator, "metadata").status, "saved");
  assert.deepEqual(routes, ["/city/artifacts/original"]);
  adapter.deactivate();
});
