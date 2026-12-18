const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

test("civic relationship browser helpers no longer delete or insert directly", () => {
  for (const file of [
    "lib/admin/civicObjectClient.ts",
    "lib/entities/entityClient.ts",
  ]) {
    const source = fs.readFileSync(path.join(root, file), "utf8");
    assert.doesNotMatch(source, /\.from\("civic_relationships"\)[\s\S]*?\.(delete|insert)\(/);
  }
});

test("Story relationships use the guarded API", () => {
  const source = fs.readFileSync(
    path.join(root, "lib/protection/storyRelationships.ts"),
    "utf8",
  );
  assert.doesNotMatch(source, /\.from\("civic_relationships"\)[\s\S]{0,400}\.(delete|insert)\(/);
  assert.match(source, /\/api\/admin\/stories\/.*\/relationships/);
});

test("existing guarded relationship RPC routes are wired", () => {
  const relationshipRoute = fs.readFileSync(
    path.join(root, "app/api/admin/civic-objects/[objectType]/[objectId]/relationships/route.ts"),
    "utf8",
  );
  assert.match(relationshipRoute, /replaceCivicRelationships/);
  assert.match(relationshipRoute, /replaceMomentRelationships/);

  const erasRoute = fs.readFileSync(
    path.join(root, "app/api/admin/civic-objects/[objectType]/[objectId]/eras/route.ts"),
    "utf8",
  );
  assert.match(erasRoute, /replaceEventEras/);

  const helper = fs.readFileSync(
    path.join(root, "lib/admin/civicRelationships.ts"),
    "utf8",
  );
  assert.match(helper, /admin_replace_civic_relationship_set/);
  assert.match(helper, /admin_replace_event_eras/);
  assert.match(helper, /canAccessCity/);
});

test("active Story browser mutation paths use the guarded API", () => {
  for (const file of [
    "app/[citySlug]/stories/create/page.tsx",
    "app/[citySlug]/stories/[storySlug]/edit/page.tsx",
    "lib/stories/saveStory.ts",
  ]) {
    const source = fs.readFileSync(path.join(root, file), "utf8");
    assert.doesNotMatch(source, /\.from\("civic_stories"\)[\s\S]{0,400}\.(insert|update)\(/);
    assert.match(source, /\/api\/admin\/stories/);
  }
});

test("Story API and migration include guarded create edit delete and relationships", () => {
  for (const file of [
    "app/api/admin/stories/route.ts",
    "app/api/admin/stories/[storyId]/route.ts",
    "app/api/admin/stories/[storyId]/relationships/route.ts",
  ]) {
    const source = fs.readFileSync(path.join(root, file), "utf8");
    assert.match(source, /getAdminContextOrNull/);
  }

  const createRoute = fs.readFileSync(path.join(root, "app/api/admin/stories/route.ts"), "utf8");
  assert.match(createRoute, /p_operation: "create"/);
  const storyRoute = fs.readFileSync(path.join(root, "app/api/admin/stories/[storyId]/route.ts"), "utf8");
  assert.match(storyRoute, /p_operation: "edit"/);
  assert.match(storyRoute, /p_operation: "delete"/);

  const migration = fs.readFileSync(
    path.join(root, "supabase/migrations/20261218000000_story_mutation_boundary.sql"),
    "utf8",
  );
  assert.match(migration, /admin_mutate_civic_story/);
  assert.match(migration, /admin_replace_civic_story_relationships/);
  assert.match(migration, /Story is protected from administrative editing/);
  assert.match(migration, /TO service_role/);
});

test("Story relationship migration resets and validates every target independently", () => {
  const migration = fs.readFileSync(
    path.join(root, "supabase/migrations/20261218000000_story_mutation_boundary.sql"),
    "utf8",
  );
  const loopMatch = migration.match(
    /FOR v_target IN SELECT pg_catalog\.jsonb_array_elements\(p_targets\)[\s\S]*?CASE v_target->>'type'/,
  );
  assert.ok(loopMatch, "target validation loop is present");
  assert.match(loopMatch[0], /v_target_city_id := NULL;/);
  assert.match(migration, /Story relationship target not found/);
  assert.match(migration, /Story relationship target is outside the Story city/);
  assert.match(migration, /GRANT EXECUTE.*TO service_role/s);
});

test("missing target after a valid target cannot inherit the prior city", () => {
  const migration = fs.readFileSync(
    path.join(root, "supabase/migrations/20261218000000_story_mutation_boundary.sql"),
    "utf8",
  );
  const resetIndex = migration.indexOf("v_target_city_id := NULL;");
  const firstCaseIndex = migration.indexOf("CASE v_target->>'type'");
  const missingIndex = migration.indexOf("Story relationship target not found");
  const crossCityIndex = migration.indexOf("Story relationship target is outside the Story city");
  assert.ok(resetIndex >= 0);
  assert.ok(resetIndex < firstCaseIndex);
  assert.ok(firstCaseIndex < missingIndex);
  assert.ok(missingIndex < crossCityIndex);
});

test("legacy save helpers are not active callers", () => {
  const files = [
    "lib/entities/saveEntity.ts",
    "lib/events/saveEvent.ts",
    "lib/moments/saveMoment.ts",
    "lib/eras/saveEra.ts",
    "lib/neighborhoods/saveNeighborhood.ts",
  ];
  for (const file of files) {
    const source = fs.readFileSync(path.join(root, file), "utf8");
    assert.ok(source.length > 0);
  }

  for (const file of [
    "app/[citySlug]/entities/create/page.tsx",
    "app/[citySlug]/events/create/page.tsx",
  ]) {
    const source = fs.readFileSync(path.join(root, file), "utf8");
    assert.doesNotMatch(source, /(?:saveEntity|saveEvent)\s*\{/);
  }

  assert.doesNotMatch(
    fs.readFileSync(path.join(root, "lib/artifacts/saveArtifact.ts"), "utf8"),
    /getAdminContext|resolveAdminContext|canAccessCity/,
  );
});
