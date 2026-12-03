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
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText, filename);
  return mod.exports;
}

const state = load("lib/protection/state.ts");
const coordinatorModule = load("lib/protection/coordinator.ts", {
  "@/lib/protection/state": state,
});
const places = load("lib/protection/placesAdapter.ts");

function createAdapter(mode = "edit") {
  const coordinator = coordinatorModule.createProtectionCoordinator();
  const adapter = new places.PlacesProtectionAdapter(
    coordinator,
    "places:harbor:edit:old-mill",
    mode,
  );
  adapter.activate();
  const baseline = places.createEmptyPlaceDraft();
  baseline.name = "Old Mill";
  baseline.slug = "old-mill";
  baseline.latitude = "47.5";
  baseline.year_built = "1890";
  adapter.initialize(baseline);
  return { adapter, coordinator, baseline };
}

function getDomain(coordinator, domainKey) {
  return coordinator.getSnapshot().domains.find((domain) => domain.domainKey === domainKey).state;
}

test("Place metadata tracks editable fields against a normalized persisted baseline", () => {
  const { adapter, coordinator, baseline } = createAdapter();
  const trackedFields = [
    "name",
    "slug",
    "place_type",
    "description",
    "latitude",
    "longitude",
    "year_built",
    "year_demolished",
    "neighborhood",
  ];

  for (const field of trackedFields) {
    const changed = { ...baseline, [field]: field === "name" ? "New Mill" : "changed" };
    adapter.updateDraft(changed);
    assert.equal(getDomain(coordinator, places.PLACE_METADATA_DOMAIN).dirty, true, field);
    adapter.updateDraft(baseline);
    assert.equal(getDomain(coordinator, places.PLACE_METADATA_DOMAIN).dirty, false, field);
  }

  adapter.updateDraft({ ...baseline, latitude: "47.500" });
  assert.equal(getDomain(coordinator, places.PLACE_METADATA_DOMAIN).status, "clean");

  adapter.updateDraft({ ...baseline, description: "draft" });
  adapter.updateDraft(baseline);
  assert.equal(getDomain(coordinator, places.PLACE_METADATA_DOMAIN).status, "clean");
  adapter.deactivate();
});

test("confirmed saves advance only the Place metadata baseline and preserve later edits", () => {
  const { adapter, coordinator, baseline } = createAdapter();
  const submitted = { ...baseline, description: "Submitted description" };
  const laterDraft = { ...submitted, description: "Edited during request" };

  adapter.updateDraft(submitted);
  adapter.beginMetadataSave();
  adapter.updateDraft(laterDraft);
  adapter.confirmMetadataSave(submitted);

  const metadata = getDomain(coordinator, places.PLACE_METADATA_DOMAIN);
  const lifecycle = getDomain(coordinator, places.PLACE_LIFECYCLE_DOMAIN);
  assert.equal(metadata.status, "dirty");
  assert.equal(metadata.dirty, true);
  assert.equal(lifecycle.status, "clean");

  adapter.updateDraft(submitted);
  assert.equal(getDomain(coordinator, places.PLACE_METADATA_DOMAIN).status, "saved");
  adapter.deactivate();
});

test("failed and unconfirmed saves retain work and cannot be silently retried", () => {
  const { adapter, coordinator, baseline } = createAdapter();
  const edited = { ...baseline, name: "Changed Mill" };
  adapter.updateDraft(edited);
  adapter.beginMetadataSave();
  adapter.failMetadataSave();
  assert.equal(getDomain(coordinator, places.PLACE_METADATA_DOMAIN).status, "failed");
  assert.equal(getDomain(coordinator, places.PLACE_METADATA_DOMAIN).dirty, true);

  adapter.beginMetadataSave();
  adapter.markMetadataUnconfirmed();
  assert.equal(getDomain(coordinator, places.PLACE_METADATA_DOMAIN).status, "unconfirmed");
  assert.throws(() => adapter.beginMetadataSave(), /Cannot begin an operation/);
  adapter.deactivate();
});

test("create confirmation accounts for server-generated slug without retrying creation", () => {
  const coordinator = coordinatorModule.createProtectionCoordinator();
  const adapter = new places.PlacesProtectionAdapter(coordinator, "places:harbor:create", "create");
  adapter.activate();
  const draft = places.createEmptyPlaceDraft();
  draft.name = "Old Mill";
  adapter.initialize(places.createEmptyPlaceDraft());
  adapter.updateDraft(draft);
  adapter.beginMetadataSave();

  const confirmed = adapter.confirmMetadataSave(draft);
  assert.equal(confirmed.slug, "old-mill");
  assert.equal(getDomain(coordinator, places.PLACE_METADATA_DOMAIN).status, "saved");

  const invalid = { ...draft, latitude: "not-a-number" };
  adapter.updateDraft(invalid);
  assert.deepEqual(places.placeDraftToMutationData(invalid), {
    ok: false,
    error: "Enter a valid latitude.",
  });
  adapter.deactivate();
});

test("lifecycle confirmation does not clean metadata and only explicit leave abandons it", () => {
  const { adapter, coordinator, baseline } = createAdapter();
  adapter.updateDraft({ ...baseline, neighborhood: "Harbor" });
  adapter.beginLifecycle();
  adapter.confirmLifecycle();

  let snapshot = coordinator.getSnapshot();
  assert.equal(snapshot.isPartiallySaved, true);
  assert.equal(getDomain(coordinator, places.PLACE_METADATA_DOMAIN).dirty, true);
  assert.equal(getDomain(coordinator, places.PLACE_LIFECYCLE_DOMAIN).status, "saved");

  adapter.abandonMetadata();
  snapshot = coordinator.getSnapshot();
  assert.equal(getDomain(coordinator, places.PLACE_METADATA_DOMAIN).status, "abandoned");
  assert.equal(getDomain(coordinator, places.PLACE_LIFECYCLE_DOMAIN).status, "saved");
  assert.equal(snapshot.isUnsafeToLeave, false);
  adapter.deactivate();
});

test("mutation confirmations validate operation, city, record and audit identity", () => {
  const result = {
    place_id: "place-1",
    city_id: "city-1",
    audit_id: "audit-1",
    operation: "edit_metadata",
  };
  const expected = { operation: "edit_metadata", cityId: "city-1", placeId: "place-1" };
  assert.equal(places.isPlaceMutationConfirmation(result, expected), true);
  assert.equal(places.isPlaceMutationConfirmation({ ...result, city_id: "city-2" }, expected), false);
  assert.equal(places.isPlaceMutationConfirmation({ ...result, audit_id: "" }, expected), false);
  assert.equal(places.isPlaceMutationConfirmation({ ...result, operation: "approve" }, expected), false);
});

test("public Place detail stays outside the Places protection provider", () => {
  const publicPage = fs.readFileSync(
    path.join(root, "app/[citySlug]/places/[placeSlug]/page.tsx"),
    "utf8",
  );
  const publicLayout = fs.readFileSync(
    path.join(root, "app/[citySlug]/places/[placeSlug]/(shell)/layout.tsx"),
    "utf8",
  );
  assert.doesNotMatch(publicPage, /PlacesProtection|usePlacesProtection|usePlacesNavigation/);
  assert.match(publicLayout, /PlacesProtectionBoundary/);
});
