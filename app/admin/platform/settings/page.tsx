import { AdminShellTitle } from "@/components/admin/AdminShellTitle";
import PlatformSettingsClient from "./PlatformSettingsClient";

export default async function PlatformSettingsPage() {
  return (
    <><AdminShellTitle title="Platform Settings" />
      <PlatformSettingsClient />
    </>
  );
}
