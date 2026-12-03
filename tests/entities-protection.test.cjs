const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

function load(file, mocks = {}) {
  const filename = path.resolve(__dirname, "..", file);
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
const event = load("lib/protection/eventsAdapter.ts");
const entity = load("lib/protection/entitiesAdapter.ts", { "@/lib/protection/eventsAdapter": event });
const policy = load("lib/protection/policy.ts");
const metadata = { name: "", slug: "", entityType: "", roles: "", summary: "", description: "",
  birthYear: null, deathYear: null, year: null, birthBadInput: false, deathBadInput: false, yearRaw: null, tags: "", eraId: "" };
const media = { thumbnailUrl: "", heroImageUrl: "", hero360Url: "", mediaUrls: [] };
function fixture() {
  const coordinator = createProtectionCoordinator();
  const adapter = new entity.EntitiesProtectionAdapter(coordinator, "entities:city:edit:id");
  adapter.activate();
  adapter.initialize("metadata", entity.entityMetadataKey(metadata));
  adapter.initialize("media", entity.entityMediaKey(media));
  adapter.initialize("relationships", entity.entityRelationshipsKey([]));
  return { coordinator, adapter };
}
function domain(coordinator, key) {
  return coordinator.getSnapshot().domains.find((item) => item.domainKey === key).state;
}
function find(node, predicate) {
  if (!node || typeof node !== "object") return undefined;
  if (predicate(node)) return node;
  for (const child of [].concat(node.props?.children || [])) {
    const result = find(child, predicate);
    if (result) return result;
  }
}

test("Entity metadata and media edits revert to their own baselines", () => {
  const { coordinator, adapter } = fixture();
  for (const [field, value] of Object.entries({
    name: "name", slug: "slug", entityType: "person", roles: "role", summary: "summary",
    description: "description", birthYear: 1900, deathYear: 2000, year: 1950,
    birthBadInput: true, deathBadInput: true, yearRaw: "invalid", tags: "tag", eraId: "era",
  })) {
    adapter.update("metadata", entity.entityMetadataKey({ ...metadata, [field]: value }));
    assert.equal(domain(coordinator, "metadata").dirty, true, field);
    adapter.update("metadata", entity.entityMetadataKey(metadata));
    assert.equal(domain(coordinator, "metadata").status, "clean", field);
  }
  for (const [field, value] of Object.entries({
    thumbnailUrl: "thumbnail", heroImageUrl: "image", hero360Url: "360", mediaUrls: ["item"],
  })) {
    adapter.update("media", entity.entityMediaKey({ ...media, [field]: value }));
    assert.equal(domain(coordinator, "media").dirty, true, field);
    assert.equal(domain(coordinator, "metadata").dirty, false, field);
    adapter.update("media", entity.entityMediaKey(media));
    assert.equal(domain(coordinator, "media").status, "clean", field);
  }
  adapter.deactivate();
});

test("Entity draft domains and lifecycle remain separate and form partial states", () => {
  const { coordinator, adapter } = fixture();
  adapter.update("metadata", entity.entityMetadataKey({ ...metadata, birthBadInput: true }));
  adapter.update("media", entity.entityMediaKey({ ...media, hero360Url: "media" }));
  adapter.update("relationships", entity.entityRelationshipsKey([{ to_type: "event", to_id: "id" }]));
  for (const action of ["approve", "hide", "restore"]) {
    adapter.begin("lifecycle"); adapter.confirm("lifecycle");
    for (const key of ["metadata", "media", "relationships"]) assert.equal(domain(coordinator, key).dirty, true, action);
  }
  adapter.begin("thumbnail-upload");
  assert.equal(policy.createNavigationGuard(coordinator).evaluate({ source: "cancel", kind: "in-app" }).decision, "block");
  adapter.confirm("thumbnail-upload");
  assert.equal(coordinator.getSnapshot().isPartiallySaved, true);
  assert.equal(domain(coordinator, "media").dirty, true);
  adapter.begin("metadata"); adapter.begin("media");
  adapter.confirmDraft("metadata", entity.entitySubmittedMetadataKey({ ...metadata, birthBadInput: true }));
  adapter.confirmDraft("media", entity.entityMediaKey({ ...media, hero360Url: "media" }));
  assert.equal(domain(coordinator, "metadata").dirty, true);
  assert.equal(domain(coordinator, "media").status, "saved");
  assert.equal(domain(coordinator, "relationships").dirty, true);
  adapter.begin("relationships"); adapter.fail("relationships", true);
  assert.equal(coordinator.getSnapshot().status, "unconfirmed");
  assert.equal(coordinator.getSnapshot().isPartiallySaved, true);
  assert.equal(adapter.canStart(), false);
  assert.equal(policy.createNavigationGuard(coordinator).evaluate({ source: "cancel", kind: "in-app" }).decision, "warn");
  adapter.deactivate();
  assert.equal(coordinator.getSnapshot().domains.length, 0);
});

for (const [component, key, setter, urlProp] of [
  ["EntityThumbnailUpload", "thumbnail-upload", "setThumbnailUrl", "thumbnailUrl"],
  ["EntityHeroImageUpload", "hero-upload", "setHeroImageUrl", "heroImageUrl"],
  ["EntityHero360Upload", "hero360-upload", "setHero360Url", "hero360Url"],
  ["EntityMediaUpload", "media-upload", "setMediaUrls", "mediaUrls"],
]) {
  test(`${component} tracks in-flight, confirmed upload and unconfirmed failures independently`, async (t) => {
    const originalAlert = global.alert;
    global.alert = () => {};
    t.after(() => { global.alert = originalAlert; });
    for (const failed of [false, true]) {
      const { coordinator, adapter } = fixture();
      let resolveUpload;
      const upload = new Promise((resolve) => { resolveUpload = resolve; });
      let received;
      const componentModule = load(`components/entities/${component}.tsx`, {
        react: { useState: (initial) => [initial, () => {}] },
        "@/lib/supabase/client": { createBrowserClient: () => ({ storage: { from: () => ({
          upload: () => upload, getPublicUrl: () => ({ data: { publicUrl: "uploaded-url" } }),
        }) } }) },
      }).default;
      const observer = {
        start: () => { if (!adapter.canStart()) return false; adapter.begin(key); return true; },
        confirm: () => adapter.confirm(key),
        unknown: () => adapter.fail(key, true),
      };
      const tree = componentModule({
        slug: "slug", citySlug: "city", [urlProp]: urlProp === "mediaUrls" ? [] : "",
        [setter]: (value) => {
          received = value;
          adapter.update("media", entity.entityMediaKey({ ...media, [urlProp]: value }));
        },
        protection: observer,
      });
      const input = find(tree, (node) => node.type === "input" && node.props.type === "file");
      const pending = input.props.onChange({ target: { files: [{ name: "test.jpg" }] } });
      assert.equal(domain(coordinator, key).status, "saving");
      assert.equal(adapter.canStart(), false);
      resolveUpload({ error: failed ? new Error("response lost") : null });
      await pending;
      assert.equal(domain(coordinator, key).status, failed ? "unconfirmed" : "saved");
      assert.equal(domain(coordinator, "media").dirty, !failed);
      assert.equal(adapter.canStart(), !failed);
      if (!failed) assert.deepEqual(received, urlProp === "mediaUrls" ? ["uploaded-url"] : "uploaded-url");
      adapter.deactivate();
    }
  });
}
