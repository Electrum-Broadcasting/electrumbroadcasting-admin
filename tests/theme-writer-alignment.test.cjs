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

test("generic create, update, and delete actions reject Theme writes", async () => {
  const mutations = [];
  const actions = load("lib/admin/actions.ts", {
    "next/cache": { revalidatePath() {} },
    "next/navigation": { redirect() {} },
    "@/lib/admin/config": {
      getTableConfig() {
        return { fields: [], route: "/admin/cities" };
      },
    },
    "@/lib/admin/data": {
      insertRow: (...args) => mutations.push(["insert", ...args]),
      updateRow: (...args) => mutations.push(["update", ...args]),
      removeRow: (...args) => mutations.push(["delete", ...args]),
    },
    "@/lib/admin/guards": { async requirePlatformAdmin() {} },
  });

  const attempts = [
    () => actions.createRecordAction("city_design_system", new FormData()),
    () => actions.updateRecordAction("city_design_system", "row-id", new FormData()),
    () => actions.deleteRecordAction("city_design_system", "row-id"),
  ];

  for (const attempt of attempts) {
    await assert.rejects(attempt, /canonical Theme editor/);
  }
  assert.deepEqual(mutations, []);
});

test("generic Theme config no longer exposes stored JSON fields", () => {
  const { adminTables } = load("lib/admin/config.ts");
  const fields = adminTables.city_design_system.fields.map(({ name }) => name);

  assert.deepEqual(fields, ["id", "city_id"]);
  assert.equal(adminTables.city_design_system.fields[1].readOnly, true);
});

test("city Theme routes delegate authoring and Protection to the canonical editor", () => {
  const routeFiles = [
    "app/admin/(protected)/city-themes/new/page.tsx",
    "app/admin/(protected)/city-themes/[id]/edit/page.tsx",
  ];

  for (const routeFile of routeFiles) {
    const source = fs.readFileSync(path.join(root, routeFile), "utf8");
    assert.match(source, /<ThemeForm/);
    assert.doesNotMatch(source, /<RecordForm|createRecordAction|updateRecordAction/);
  }

  const layout = fs.readFileSync(
    path.join(root, "app/admin/(protected)/layout.tsx"),
    "utf8",
  );
  assert.match(layout, /ThemeProtectionBoundary/);
});

test("canonical API keeps server DTO validation and publication role checks", () => {
  const source = fs.readFileSync(
    path.join(root, "app/api/admin/themes/[cityId]/route.ts"),
    "utf8",
  );

  assert.match(source, /validateTheme\(payload\[field\]\)/);
  assert.match(source, /hasPublished && !isCEO && !isPlatformAdmin/);
});

test("canonical API preserves draft and publish role boundaries", async () => {
  const catalog = load("src/lib/lovable-theme.ts");
  const validation = load("lib/themes/validateTheme.ts", {
    "@/src/lib/lovable-theme": catalog,
  });
  let admin = { role: "CITY_ADMIN", city_ids: ["city-1"], user_id: "admin-1" };
  const writes = [];
  const route = load("app/api/admin/themes/[cityId]/route.ts", {
    "next/server": {
      NextResponse: {
        json(body, init = {}) {
          return new Response(JSON.stringify(body), { status: init.status ?? 200 });
        },
      },
    },
    "@/lib/supabase/server": {
      createSupabaseServerClient() {
        return {
          from(table) {
            assert.equal(table, "city_design_system");
            return {
              async upsert(values, options) {
                writes.push({ values, options });
                return { error: null };
              },
            };
          },
        };
      },
    },
    "@/lib/admin/context": { async getAdminContext() { return admin; } },
    "@/lib/themes/validateTheme": validation,
    "@/src/lib/lovable-theme": catalog,
  });
  const theme = catalog.createDefaultLovableTheme();
  const request = (payload) => new Request("http://localhost/api/admin/themes/city-1", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const params = { params: { cityId: "city-1" } };

  const draftResponse = await route.PATCH(request({ draft_theme: theme }), params);
  assert.equal(draftResponse.status, 200);
  assert.deepEqual(writes[0].values, {
    city_id: "city-1",
    updated_by: "admin-1",
    updated_at: writes[0].values.updated_at,
    draft_theme: theme,
  });

  const cityPublishResponse = await route.PATCH(
    request({ draft_theme: null, published_theme: theme }),
    params,
  );
  assert.equal(cityPublishResponse.status, 403);
  assert.equal(writes.length, 1);

  admin = { role: "EDITOR", city_ids: ["city-1"], user_id: "editor-1" };
  const editorResponse = await route.PATCH(request({ draft_theme: theme }), params);
  assert.equal(editorResponse.status, 403);
  assert.equal(writes.length, 1);

  admin = { role: "PLATFORM_ADMIN", city_ids: [], user_id: "platform-1" };
  const publishResponse = await route.PATCH(
    request({ draft_theme: null, published_theme: theme }),
    params,
  );
  assert.equal(publishResponse.status, 200);
  assert.equal(writes.length, 2);
  assert.equal(writes[1].values.draft_theme, null);
  assert.deepEqual(writes[1].values.published_theme, theme);

  const lowContrastTheme = { ...theme, foreground: theme.background };
  const contrastResponse = await route.PATCH(
    request({ draft_theme: null, published_theme: lowContrastTheme }),
    params,
  );
  assert.equal(contrastResponse.status, 422);
  assert.equal(writes.length, 2);

  const invalidLightnessTheme = { ...theme, background: "oklch(1.01 0.02 240)" };
  const lightnessResponse = await route.PATCH(
    request({ draft_theme: invalidLightnessTheme }),
    params,
  );
  assert.equal(lightnessResponse.status, 422);
  assert.equal(writes.length, 2);

  const negativeLightnessTheme = { ...theme, background: "oklch(-0.1 0.02 240)" };
  const negativeLightnessResponse = await route.PATCH(
    request({ draft_theme: negativeLightnessTheme }),
    params,
  );
  assert.equal(negativeLightnessResponse.status, 422);
  assert.equal(writes.length, 2);
});
