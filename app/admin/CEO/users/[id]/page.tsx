import { AdminShellTitle } from "@/components/admin/AdminShellTitle";
import {
  UserForm,
  type AdminUserRow,
  type CityRow,
} from "@/components/admin/CEO/users/UserForm";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import Link from "next/link";
import { getAdminUserForManagement } from "@/lib/admin/user-management";

async function getCities(): Promise<CityRow[]> {
  const supabase = createSupabaseServerClient();
  const { data } = await supabase
    .from("cities")
    .select("id, name, slug")
    .order("name");

  return (data as CityRow[]) ?? [];
}

export default async function EditUserPage({
  params,
}: {
  params: { id: string };
}) {
  const user = await getAdminUserForManagement(params.id);
  const cities = await getCities();

  if (!user) {
    return (
      <><AdminShellTitle title="User Not Found" />
        <p className="text-red-600">User not found.</p>
        <Link href="/admin/CEO/users" className="text-ink underline">
          Back to Users
        </Link>
      </>
    );
  }

  return (
    <><AdminShellTitle title="Edit User" />
      <div className="max-w-xl">
        <h2 className="text-xl font-semibold text-ink mb-6">Edit User</h2>
        <UserForm mode="edit" user={user} cities={cities} />

        <div className="pt-4">
          <Link
            href={`/admin/CEO/users/${user.id}/delete`}
            className="text-red-600 hover:underline text-sm"
          >
            Delete User
          </Link>
        </div>
      </div>
    </>
  );
}
