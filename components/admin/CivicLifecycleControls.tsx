"use client";

export default function CivicLifecycleControls({
  actions, busy, unconfirmed, transition, error, processing = busy,
}: {
  actions: {
    status: string | null;
    isPublished: boolean | null;
    canApprove: boolean;
    canHide: boolean;
    canRestore: boolean;
  } | null;
  busy: boolean;
  unconfirmed: boolean;
  transition: (operation: "approve" | "hide" | "restore") => void;
  error?: string | null;
  processing?: boolean;
}) {
  const disabled = busy || unconfirmed;
  const statusColor = actions?.status === "approved" ? "bg-green-100 text-green-900"
    : actions?.status === "pending" ? "bg-amber-100 text-amber-900"
    : "bg-slate-100 text-slate-900";
  return (
    <section aria-label="Workflow" className="rounded-lg border border-slate-300 bg-white p-4 text-slate-900">
      <h2 className="text-base font-semibold">Workflow</h2>
      {!actions ? (
        <p className="mt-3 text-sm" role={error ? "alert" : "status"}>
          {error ? "Workflow status and actions are unavailable. See the error above." : "Loading workflow status and actions…"}
        </p>
      ) : (
        <>
          <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-3 text-sm">
            <div>
              <dt className="font-medium text-slate-700">Workflow status</dt>
              <dd className={`mt-1 inline-block rounded-full px-3 py-1 font-semibold capitalize ${statusColor}`}>
                {actions.status || "Unavailable"}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-700">Publication status</dt>
              <dd className="mt-1 inline-block rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-900">
                {actions.isPublished === true ? "Published" : actions.isPublished === false ? "Unpublished" : "Unavailable"}
              </dd>
            </div>
          </dl>
          <div className="mt-4">
            <h3 className="text-sm font-medium text-slate-700">Workflow actions</h3>
            {(actions.canApprove || actions.canHide || actions.canRestore) ? (
              <div className="civic-action-bar mt-2">
                {actions.canApprove && <button className="civic-action-secondary" disabled={disabled} onClick={() => transition("approve")}>Approve</button>}
                {actions.canHide && <button className="civic-action-secondary" disabled={disabled} onClick={() => transition("hide")}>Hide</button>}
                {actions.canRestore && <button className="civic-action-secondary" disabled={disabled} onClick={() => transition("restore")}>Restore to Pending</button>}
              </div>
            ) : <p className="mt-2 text-sm text-slate-700">No workflow actions available.</p>}
          </div>
          {processing && <p className="mt-3 text-sm" role="status">Processing…</p>}
        </>
      )}
    </section>
  );
}
