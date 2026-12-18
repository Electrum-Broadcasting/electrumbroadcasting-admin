import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY } from "@/lib/supabase/env";

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      get(name: any) {
        return req.cookies.get(name)?.value;
      },
      set(name: string, value: string, options: any) {
        res.cookies.set(name, value, options);
      },
      remove(name: string, options: any) {
        res.cookies.set(name, "", options);
      },
    },
  });

  // Refresh session if needed
  await supabase.auth.getSession();

  const publicCityMatch = req.nextUrl.pathname.match(
    /^\/([^/]+)\/(stories|places|events|moments|artifacts|entities|neighborhoods|eras)(\/|$)/,
  );
  if (publicCityMatch) {
    const citySlug = publicCityMatch[1];
    if (!["admin", "editor", "contributor", "api", "cities"].includes(citySlug)) {
      const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: city, error } = await service
        .from("cities")
        .select("id")
        .eq("slug", citySlug)
        .maybeSingle();
      if (error) {
        console.error("Failed to resolve public city context:", error);
        return new NextResponse("City lookup failed", { status: 500 });
      }
      if (!city) {
        return new NextResponse("City not found", { status: 404 });
      }
    }
  }

  const cityIdMatch = req.nextUrl.pathname.match(/^\/admin\/city\/([^/]+)(\/|$)/);
  if (cityIdMatch) {
    const cityId = cityIdMatch[1];
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
    const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const [{ data: city, error: cityError }, { data: admin, error: adminError }] =
      await Promise.all([
        service.from("cities").select("id").eq("id", cityId).maybeSingle(),
        service
          .from("admin_users")
          .select("role,status,city_ids")
          .eq("auth_uid", user.id)
          .maybeSingle(),
      ]);
    if (cityError || adminError) {
      console.error("Failed to resolve administrative city context:", cityError ?? adminError);
      return new NextResponse("City lookup failed", { status: 500 });
    }
    if (!city) {
      return new NextResponse("City not found", { status: 404 });
    }
    if (!admin || admin.status !== "active") {
      return new NextResponse("Forbidden", { status: 403 });
    }
    if ((admin.role === "CITY_ADMIN" || admin.role === "EDITOR")
        && !(Array.isArray(admin.city_ids) && admin.city_ids.includes(cityId))) {
      return new NextResponse("Forbidden", { status: 403 });
    }
  }

  // Next 14 pages cannot directly set a 403 status from a server component.
  if (/^\/admin\/cities\/[^/]+\/safety\/?$/.test(req.nextUrl.pathname)) {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return NextResponse.redirect(new URL("/login?error=Not%20authenticated", req.url));
    const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: admin, error: adminError } = await service.from("admin_users")
      .select("role, status, auth_uid, user_id").eq("auth_uid", user.id).maybeSingle();
    if (adminError) {
      console.error("Failed to authorize safety page:", adminError);
      return new NextResponse("Unable to authorize safety page", { status: 500 });
    }
    if (!admin
        || admin.status !== "active"
        || admin.auth_uid !== user.id
        || admin.user_id !== user.id
        || admin.role === "EDITOR") {
      return new NextResponse("Forbidden", { status: 403 });
    }
  }

  return res;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/editor/:path*",
    "/:citySlug/stories/:path*",
    "/:citySlug/places/:path*",
    "/:citySlug/events/:path*",
    "/:citySlug/moments/:path*",
    "/:citySlug/artifacts/:path*",
    "/:citySlug/entities/:path*",
    "/:citySlug/neighborhoods/:path*",
    "/:citySlug/eras/:path*",
  ],
};
