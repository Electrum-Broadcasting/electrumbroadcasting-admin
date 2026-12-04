const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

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
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText, filename);
  return mod.exports;
}

const state = load("lib/protection/state.ts");
const coordinatorModule = load("lib/protection/coordinator.ts", {
  "@/lib/protection/state": state,
});
const policy = load("lib/protection/policy.ts");
const clean = state.createCleanProtectionState;

function fixture() {
  const coordinator = coordinatorModule.createProtectionCoordinator();
  coordinator.registerSource("places/create");
  return coordinator;
}

test("protection state transitions preserve unsaved edits through saves and failures", () => {
  let current = clean();
  current = state.transitionProtectionState(current, { type: "edit" });
  assert.deepEqual(current, { status: "dirty", dirty: true, hasConfirmedWrite: false });

  current = state.transitionProtectionState(current, { type: "begin" });
  assert.equal(current.status, "saving");
  current = state.transitionProtectionState(current, { type: "edit" });
  assert.equal(current.status, "saving");
  assert.equal(current.dirty, true);

  current = state.transitionProtectionState(current, { type: "confirm", dirtyAfterSave: true });
  assert.equal(current.status, "dirty");
  assert.equal(current.hasConfirmedWrite, true);

  current = state.transitionProtectionState(current, { type: "begin" });
  current = state.transitionProtectionState(current, { type: "confirm" });
  assert.deepEqual(current, { status: "saved", dirty: false, hasConfirmedWrite: true });

  current = state.transitionProtectionState(current, { type: "edit" });
  current = state.transitionProtectionState(current, { type: "fail" });
  assert.equal(current.status, "failed");
  assert.equal(current.dirty, true);
  current = state.transitionProtectionState(current, { type: "revert" });
  assert.equal(current.status, "saved");
  assert.equal(current.dirty, false);
});

test("unconfirmed and retry-pending transitions require preserved retry context", () => {
  let current = state.transitionProtectionState(clean(), { type: "begin" });
  current = state.transitionProtectionState(current, { type: "unknown" });
  assert.equal(current.status, "unconfirmed");
  assert.throws(() => state.transitionProtectionState(current, {
    type: "retry-pending", retryContext: { key: "", fingerprint: "" },
  }), /non-empty/);

  const retryContext = { key: "key-1", fingerprint: "payload-1" };
  current = state.transitionProtectionState(current, {
    type: "retry-pending", retryContext,
  });
  assert.equal(current.status, "retry-pending");
  assert.deepEqual(current.retryContext, retryContext);
  current = state.transitionProtectionState(current, { type: "retry-started" });
  assert.equal(current.status, "saving");
  assert.deepEqual(current.retryContext, retryContext);
  current = state.transitionProtectionState(current, { type: "unknown" });
  current = state.transitionProtectionState(current, {
    type: "reconcile", committed: true,
  });
  assert.equal(current.status, "saved");
  assert.equal(current.retryContext, undefined);
  assert.throws(() => state.transitionProtectionState(current, { type: "unknown" }), /Cannot mark/);
});

test("coordinator retains retry identity through repeated uncertain retries", () => {
  const coordinator = fixture();
  coordinator.registerDomain("places/create", "relationships");
  const transition = (event) => coordinator.transitionDomain("places/create", "relationships", event);
  const context = { key: "key-1", fingerprint: "payload-1" };
  transition({ type: "begin" });
  transition({ type: "unknown" });
  transition({ type: "retry-pending", retryContext: context });
  for (let attempt = 0; attempt < 2; attempt++) {
    transition({ type: "retry-started" });
    assert.throws(() => transition({ type: "fail" }), /earlier outcome is unconfirmed/);
    transition({ type: "unknown" });
    assert.deepEqual(coordinator.getSnapshot().domains[0].state.retryContext, context);
    assert.throws(() => transition({
      type: "retry-pending", retryContext: { ...context, fingerprint: "changed" },
    }), /Cannot replace/);
    transition({ type: "retry-pending", retryContext: context });
  }
  transition({ type: "retry-started" });
  transition({ type: "confirm" });
  assert.equal(coordinator.getSnapshot().domains[0].state.status, "saved");
  assert.equal(coordinator.getSnapshot().domains[0].state.retryContext, undefined);

  transition({ type: "begin" });
  transition({ type: "unknown" });
  transition({ type: "retry-pending", retryContext: context });
  transition({ type: "retry-started" });
  transition({ type: "unknown" });
  transition({ type: "reconcile", committed: false, dirtyAfterReconcile: true });
  assert.equal(coordinator.getSnapshot().domains[0].state.status, "dirty");
  assert.equal(coordinator.getSnapshot().domains[0].state.retryContext, undefined);
});

test("abandoned state is terminal and clean states cannot contain dirty input", () => {
  const abandoned = state.transitionProtectionState(
    { ...clean(), status: "dirty", dirty: true },
    { type: "abandon" },
  );
  assert.equal(abandoned.status, "abandoned");
  assert.throws(() => state.transitionProtectionState(abandoned, { type: "edit" }), /abandoned/);
  assert.throws(() => state.aggregateProtectionStates([{
    sourceKey: "s", domainKey: "d",
    state: { ...clean(), dirty: true },
  }]), /clean state cannot be dirty/);
});

test("registration and updates are stable, idempotent and observable", () => {
  const coordinator = fixture();
  let notifications = 0;
  const unsubscribe = coordinator.subscribe(() => notifications++);
  assert.throws(() => coordinator.registerSource(" "), /non-empty stable key/);
  coordinator.registerSource("places/create");
  coordinator.registerDomain("places/create", "metadata");
  coordinator.registerDomain("places/create", "metadata");
  assert.equal(coordinator.getSnapshot().domains.length, 1);
  assert.equal(notifications, 1);

  coordinator.transitionDomain("places/create", "metadata", { type: "edit" });
  assert.equal(coordinator.getSnapshot().status, "dirty");
  assert.equal(notifications, 2);

  coordinator.updateDomain("places/create", "metadata", {
    status: "dirty", dirty: true, hasConfirmedWrite: false,
  });
  assert.equal(notifications, 2);
  assert.throws(() => coordinator.registerDomain(
    "places/create", "metadata", { ...clean(), hasConfirmedWrite: true },
  ), /already registered/);
  assert.throws(() => coordinator.registerDomain("places/create", " "), /non-empty stable key/);
  assert.throws(() => coordinator.registerDomain("places/create", "invalid", {
    status: "retry-pending", dirty: true, hasConfirmedWrite: false,
  }), /requires retry context/);
  assert.equal(coordinator.getSnapshot().domains.length, 1, "invalid registrations must not mutate the store");
  assert.throws(() => coordinator.updateDomain("places/create", "missing", clean()), /not registered/);

  coordinator.unregisterDomain("places/create", "metadata");
  coordinator.unregisterDomain("places/create", "metadata");
  assert.equal(coordinator.getSnapshot().status, "clean");
  coordinator.unregisterSource("places/create");
  coordinator.unregisterSource("places/create");
  assert.equal(coordinator.getSnapshot().domains.length, 0);
  unsubscribe();
});

test("aggregation retains partial, retry-pending and unconfirmed dimensions by editor", () => {
  const coordinator = fixture();
  coordinator.registerDomain("places/create", "metadata");
  coordinator.registerDomain("places/create", "relationships");
  coordinator.transitionDomain("places/create", "metadata", { type: "begin" });
  coordinator.transitionDomain("places/create", "metadata", { type: "confirm" });
  coordinator.transitionDomain("places/create", "relationships", { type: "edit" });
  let snapshot = coordinator.getSnapshot();
  assert.equal(snapshot.status, "partially-saved");
  assert.equal(snapshot.hasSaved, true);
  assert.equal(snapshot.hasDirty, true);
  assert.equal(snapshot.isPartiallySaved, true);

  coordinator.transitionDomain("places/create", "relationships", { type: "begin" });
  coordinator.transitionDomain("places/create", "relationships", { type: "unknown" });
  snapshot = coordinator.getSnapshot();
  assert.equal(snapshot.hasUnconfirmed, true);
  assert.equal(snapshot.isPartiallySaved, true);
  assert.equal(snapshot.isUnsafeToLeave, true);

  coordinator.registerSource("eras/edit");
  coordinator.registerDomain("eras/edit", "metadata");
  coordinator.transitionDomain("eras/edit", "metadata", { type: "edit" });
  assert.equal(coordinator.getSnapshot().isPartiallySaved, true);
  assert.equal(
    state.aggregateProtectionStates([
      { sourceKey: "one", domainKey: "saved", state: { status: "saved", dirty: false, hasConfirmedWrite: true } },
      { sourceKey: "two", domainKey: "dirty", state: { status: "dirty", dirty: true, hasConfirmedWrite: false } },
    ]).isPartiallySaved,
    false,
    "independent editors do not form one partial-save transaction",
  );
});

test("navigation decision and prompt models cover clean, dirty, partial, saving and unknown work", () => {
  const coordinator = fixture();
  const guard = policy.createNavigationGuard(coordinator);
  const pageLink = { source: "page-link", kind: "in-app" };
  assert.deepEqual(guard.evaluate(pageLink), { decision: "allow", prompt: null });

  coordinator.registerDomain("places/create", "metadata");
  coordinator.transitionDomain("places/create", "metadata", { type: "edit" });
  let result = guard.evaluate(pageLink);
  assert.equal(result.decision, "warn");
  assert.equal(result.prompt.kind, "dirty");
  assert.deepEqual(result.prompt.choices.map((choice) => choice.id), ["stay", "leave"]);

  coordinator.registerDomain("places/create", "relationships");
  coordinator.transitionDomain("places/create", "metadata", { type: "begin" });
  coordinator.transitionDomain("places/create", "metadata", { type: "confirm" });
  coordinator.transitionDomain("places/create", "relationships", { type: "edit" });
  result = guard.evaluate(pageLink);
  assert.equal(result.prompt.kind, "partially-saved");
  coordinator.unregisterDomain("places/create", "relationships");
  coordinator.transitionDomain("places/create", "metadata", { type: "edit" });

  coordinator.transitionDomain("places/create", "metadata", { type: "begin" });
  result = guard.evaluate(pageLink);
  assert.equal(result.decision, "block");
  assert.equal(result.prompt.kind, "saving");
  assert.deepEqual(result.prompt.choices.map((choice) => choice.id), ["stay"]);
  assert.equal(guard.evaluate({ source: "reload", kind: "unload" }).decision, "warn");

  coordinator.transitionDomain("places/create", "metadata", { type: "unknown" });
  result = guard.evaluate(pageLink);
  assert.equal(result.decision, "warn");
  assert.equal(result.prompt.kind, "unconfirmed");

  coordinator.transitionDomain("places/create", "metadata", {
    type: "retry-pending", retryContext: { key: "k", fingerprint: "f" },
  });
  result = guard.evaluate({ source: "shell-link", kind: "in-app" });
  assert.equal(result.prompt.kind, "retry-pending");
  assert.equal(result.prompt.choices[1].id, "leave");

  const labels = new Set([
    "shell-link", "page-link", "router-push", "router-replace", "router-back",
    "router-forward", "cancel", "save-redirect", "panorama-link",
    "ingestion-link", "city-switch", "reload", "tab-close", "external-navigation",
  ]);
  for (const source of labels) {
    assert.ok(["allow", "warn", "block"].includes(
      guard.evaluate({ source, kind: source === "reload" || source === "tab-close" || source === "external-navigation" ? "unload" : "in-app" }).decision,
    ));
  }
});

test("unload bridge is data-only and has no browser event side effects", () => {
  const coordinator = fixture();
  const bridge = policy.createUnloadBridge(coordinator);
  assert.deepEqual(bridge.getSnapshot(), { shouldWarn: false, message: null });
  coordinator.registerDomain("places/create", "metadata");
  coordinator.transitionDomain("places/create", "metadata", { type: "edit" });
  assert.deepEqual(bridge.getSnapshot(), {
    shouldWarn: true,
    message: "You may have unsaved or unconfirmed work.",
  });
  const source = fs.readFileSync(path.join(root, "lib/protection/policy.ts"), "utf8");
  assert.doesNotMatch(source, /window|addEventListener\s*\(/);
});

test("provider exposes an independent coordinator and an initial snapshot", () => {
  const { ProtectionProvider, useProtectionCoordinator, useProtectionSnapshot } =
    load("components/admin/protection/ProtectionProvider.tsx", {
      "@/lib/protection/coordinator": coordinatorModule,
    });
  let exposedCoordinator;
  let renderedSnapshot;
  function Probe() {
    exposedCoordinator = useProtectionCoordinator();
    renderedSnapshot = useProtectionSnapshot();
    return React.createElement("span", null, renderedSnapshot.status);
  }

  const html = renderToStaticMarkup(
    React.createElement(ProtectionProvider, null, React.createElement(Probe)),
  );
  assert.equal(html, "<span>clean</span>");
  assert.ok(exposedCoordinator instanceof coordinatorModule.ProtectionCoordinator);
  assert.equal(renderedSnapshot.domains.length, 0);
  assert.doesNotMatch(
    fs.readFileSync(path.join(root, "components/admin/protection/ProtectionProvider.tsx"), "utf8"),
    /CivicShell|AdminShell|identity|auth|supabase/i,
  );
});

test("navigation guard is an evaluation interface, not a router interceptor", () => {
  const source = fs.readFileSync(path.join(root, "lib/protection/policy.ts"), "utf8");
  assert.doesNotMatch(source, /next\/navigation|next\/link|router\.(push|replace|back)|addEventListener/);
  const coordinator = fixture();
  let navigated = false;
  const guard = policy.createNavigationGuard(coordinator);
  const evaluation = guard.evaluate({ source: "router-push", kind: "in-app" });
  assert.equal(evaluation.decision, "allow");
  assert.equal(navigated, false);
});
