import { AdminShellTitle } from "@/components/admin/AdminShellTitle";
import { SystemLogsClient } from "./SystemLogsClient";

export default async function SystemLogsPage() {
  return (
    <><AdminShellTitle title="System Logs" />
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">System Logs</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Review platform, security, and administrative events.
          </p>
        </div>
        <SystemLogsClient />
      </div>
    </>
  );
}
