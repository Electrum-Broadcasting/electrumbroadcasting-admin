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
  mod._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    filename,
  );
  return mod.exports;
}

const state = load("lib/protection/state.ts");
const { createProtectionCoordinator } = load("lib/protection/coordinator.ts", {
  "@/lib/protection/state": state,
});
const storyAdapter = load("lib/protection/storiesAdapter.ts");
const relationshipStore = load("lib/protection/storyRelationships.ts");
const navigationPolicy = load("lib/protection/policy.ts");

function fixture(config = storyAdapter.STORY_CITY_EDITOR_CONFIG) {
  const coordinator = createProtectionCoordinator();
  const adapter = new storyAdapter.StoriesProtectionAdapter(
    coordinator,
    "stories:city:edit:story-id",
    config,
  );
  adapter.activate();
  adapter.initialize("story-row", "row-0");
  if (config.draftDomains.includes("relationships")) {
    adapter.initialize("relationships", "relationships-0");
  }
  for (const domain of config.uploadDomains) adapter.initializeUpload(domain);
  return { coordinator, adapter };
}

function domainState(coordinator, domainKey) {
  return coordinator
    .getSnapshot()
    .domains.find((entry) => entry.domainKey === domainKey).state;
}

function fakeSupabase({ rows = [], deleteError = null, insertError = null } = {}) {
  const calls = [];
  return {
    calls,
    from(table) {
      let action = "select";
      let range = [0, 999];
      let inserted = null;
      const builder = {
        select() {
          action = "select";
          return this;
        },
        delete() {
          action = "delete";
          return this;
        },
        insert(values) {
          action = "insert";
          inserted = values;
          return this;
        },
        eq() {
          return this;
        },
        order() {
          return this;
        },
        range(start, end) {
          range = [start, end];
          return this;
        },
        then(resolve, reject) {
          calls.push({ table, action, range, inserted });
          const result =
            action === "select"
              ? {
                  data: rows.slice(range[0], range[1] + 1),
                  error: null,
                  count: rows.length,
                }
              : { error: action === "delete" ? deleteError : insertError };
          return Promise.resolve(result).then(resolve, reject);
        },
      };
      return builder;
    },
  };
}

test("Story row, relationships, and uploaded media remain independent protection domains", () => {
  const { coordinator, adapter } = fixture();
  adapter.update("story-row", "row-1");
  adapter.update("relationships", "relationships-1");
  assert.equal(domainState(coordinator, "story-row").dirty, true);
  assert.equal(domainState(coordinator, "relationships").dirty, true);

  adapter.begin("story-row");
  adapter.confirmDraft("story-row", "row-1");
  assert.equal(domainState(coordinator, "story-row").status, "saved");
  assert.equal(domainState(coordinator, "relationships").status, "dirty");
  assert.equal(coordinator.getSnapshot().isPartiallySaved, true);

  adapter.begin("relationships");
  adapter.failDraft("relationships", true);
  assert.equal(domainState(coordinator, "relationships").status, "unconfirmed");
  assert.equal(adapter.canStartSave(), false);

  adapter.reconcileDraft("relationships", "relationships-0", "relationships-1");
  assert.equal(domainState(coordinator, "relationships").status, "failed");
  assert.equal(domainState(coordinator, "relationships").dirty, true);
  assert.equal(adapter.canStartSave(), true);

  adapter.begin("relationships");
  adapter.confirmDraft("relationships", "relationships-1");
  assert.equal(domainState(coordinator, "relationships").status, "saved");

  const uploadDomain = "media-upload-hero-360";
  adapter.beginUpload(uploadDomain);
  adapter.confirmUpload(uploadDomain, "https://cdn.example/hero.jpg");
  assert.equal(domainState(coordinator, uploadDomain).status, "dirty");
  adapter.confirmUploadReference(uploadDomain, "https://cdn.example/hero.jpg");
  assert.equal(domainState(coordinator, uploadDomain).status, "saved");
  adapter.deactivate();
});

test("definitive upload failure remains unsafe and unknown upload blocks another attempt", () => {
  const { coordinator, adapter } = fixture();
  const domain = "media-upload-thumbnail-360";
  adapter.beginUpload(domain);
  adapter.failUpload(domain, false);
  assert.equal(domainState(coordinator, domain).status, "failed");
  assert.equal(domainState(coordinator, domain).dirty, true);
  assert.equal(coordinator.getSnapshot().isUnsafeToLeave, true);

  adapter.beginUpload(domain);
  adapter.failUpload(domain, true);
  assert.equal(domainState(coordinator, domain).status, "unconfirmed");
  assert.equal(adapter.canStartSave(), false);
  adapter.deactivate();
});

test("Story server errors distinguish definitive PostgREST failures from unknown outcomes", () => {
  assert.equal(
    storyAdapter.isAmbiguousStoryOutcome({
      code: "42501",
      message: "permission denied",
    }),
    false,
  );
  assert.equal(
    storyAdapter.isAmbiguousStoryOutcome({
      code: "PGRST116",
      message: "row not found",
    }),
    false,
  );
  assert.equal(
    storyAdapter.isAmbiguousStoryOutcome({ status: 503, code: "23505" }),
    true,
  );
  assert.equal(storyAdapter.isAmbiguousStoryOutcome({ code: "ECONNRESET" }), true);
  assert.equal(storyAdapter.isAmbiguousStoryOutcome(new Error("network lost")), true);
});

test("Story navigation preserves state on Stay, abandons only on explicit Leave, and blocks Saving", (t) => {
  const coordinator = createProtectionCoordinator();
  const adapter = new storyAdapter.StoriesProtectionAdapter(
    coordinator,
    "stories:city:edit:story-id",
    storyAdapter.STORY_CITY_EDITOR_CONFIG,
  );
  adapter.activate();
  adapter.initialize("story-row", "row-0");
  adapter.initialize("relationships", "relationships-0");
  for (const domain of storyAdapter.STORY_CITY_EDITOR_CONFIG.uploadDomains) {
    adapter.initializeUpload(domain);
  }
  adapter.update("story-row", "row-1");

  const previousWindow = global.window;
  const alerts = [];
  global.window = {
    confirm: () => false,
    alert: (message) => alerts.push(message),
  };
  t.after(() => {
    global.window = previousWindow;
    adapter.deactivate();
  });

  const storiesProtection = load("components/admin/protection/StoriesProtection.tsx", {
    react: {
      useCallback: (callback) => callback,
      useEffect() {},
      useMemo: (factory) => factory(),
      useState: (initial) => [typeof initial === "function" ? initial() : initial, () => {}],
    },
    "@/components/admin/protection/ProtectionProvider": {
      ProtectionProvider() {},
      useProtectionCoordinator: () => coordinator,
      useProtectionSnapshot: () => coordinator.getSnapshot(),
    },
    "@/lib/protection/storiesAdapter": storyAdapter,
    "@/lib/protection/policy": navigationPolicy,
  });
  const navigate = storiesProtection.useStoriesNavigation();

  assert.equal(navigate("page-link"), false);
  assert.equal(domainState(coordinator, "story-row").status, "dirty");

  global.window.confirm = () => true;
  assert.equal(navigate("cancel"), true);
  assert.equal(domainState(coordinator, "story-row").status, "abandoned");

  const saving = new storyAdapter.StoriesProtectionAdapter(
    coordinator,
    "stories:city:create",
    storyAdapter.STORY_CITY_EDITOR_CONFIG,
  );
  saving.activate();
  saving.initialize("story-row", "row-0");
  saving.initialize("relationships", "relationships-0");
  for (const domain of storyAdapter.STORY_CITY_EDITOR_CONFIG.uploadDomains) {
    saving.initializeUpload(domain);
  }
  saving.update("story-row", "row-1");
  saving.begin("story-row");
  assert.equal(navigate("shell-link"), false);
  assert.equal(
    coordinator.getSnapshot().domains.find(
      (entry) =>
        entry.sourceKey === "stories:city:create" &&
        entry.domainKey === "story-row",
    ).state.status,
    "saving",
  );
  assert.equal(alerts.length, 1);
  saving.deactivate();
});

test("protected admin Story config does not register relationship or freeze domains", () => {
  const { coordinator, adapter } = fixture(storyAdapter.STORY_ADMIN_EDIT_CONFIG);
  const keys = coordinator.getSnapshot().domains.map(({ domainKey }) => domainKey);
  assert.ok(keys.includes("story-row"));
  assert.ok(!keys.includes("relationships"));
  assert.ok(!keys.includes("freeze"));
  adapter.deactivate();
});

test("canonical Story relationship reads paginate and reject incomplete snapshots", async () => {
  const rows = Array.from({ length: 1001 }, (_, index) => ({
    from_type: "story",
    from_id: "story-id",
    to_type: "entity",
    to_id: `target-${index}`,
  }));
  const supabase = fakeSupabase({ rows });
  const result = await relationshipStore.loadStoryRelationships(supabase, "story-id");
  assert.equal(result.length, 1001);
  assert.deepEqual(
    supabase.calls.map(({ range }) => range),
    [[0, 999], [1000, 1999]],
  );

  const incomplete = fakeSupabase({ rows: rows.slice(0, 10) });
  incomplete.from = () => {
    const builder = {
      select() { return this; },
      eq() { return this; },
      order() { return this; },
      range() { return this; },
      then(resolve) {
        return Promise.resolve({
          data: rows.slice(0, 10),
          error: null,
          count: 11,
        }).then(resolve);
      },
    };
    return builder;
  };
  await assert.rejects(
    relationshipStore.loadStoryRelationships(incomplete, "story-id"),
    /incomplete/,
  );
});

test("Story relationship replacement validates before delete and binds the Story ID", async () => {
  const supabase = fakeSupabase();
  await assert.rejects(
    relationshipStore.replaceStoryRelationships(supabase, "story-id", [
      { to_type: "entity", to_id: "" },
    ]),
    /missing its target/,
  );
  assert.equal(supabase.calls.length, 0);

  await relationshipStore.replaceStoryRelationships(supabase, "story-id", [
    { to_type: "entity", to_id: "entity-id" },
  ]);
  assert.deepEqual(
    supabase.calls.map(({ action }) => action),
    ["delete", "insert"],
  );
  assert.deepEqual(supabase.calls[1].inserted, [
    {
      from_type: "story",
      from_id: "story-id",
      to_type: "entity",
      to_id: "entity-id",
    },
  ]);
});

test("Story relationship delete failure never proceeds to insertion", async () => {
  const supabase = fakeSupabase({ deleteError: new Error("delete rejected") });
  await assert.rejects(
    relationshipStore.replaceStoryRelationships(supabase, "story-id", [
      { to_type: "entity", to_id: "entity-id" },
    ]),
    /delete rejected/,
  );
  assert.deepEqual(
    supabase.calls.map(({ action }) => action),
    ["delete"],
  );
});

test("only the approved Story editor routes mount Story protection", () => {
  const create = fs.readFileSync(
    path.join(root, "app/[citySlug]/stories/create/page.tsx"),
    "utf8",
  );
  const edit = fs.readFileSync(
    path.join(root, "app/[citySlug]/stories/[storySlug]/edit/page.tsx"),
    "utf8",
  );
  const adminEdit = fs.readFileSync(
    path.join(root, "app/admin/(protected)/stories/[id]/edit/EditStoryClientWrapper.tsx"),
    "utf8",
  );
  const protectedCreate = fs.readFileSync(
    path.join(root, "app/admin/(protected)/stories/new/page.tsx"),
    "utf8",
  );
  for (const source of [create, edit, adminEdit]) {
    assert.match(source, /StoriesProtectionBoundary/);
    assert.match(source, /useStoryProtection/);
  }
  assert.doesNotMatch(protectedCreate, /StoriesProtectionBoundary|useStoryProtection/);
});
