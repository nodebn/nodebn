import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

// Only seller and account pages run this middleware; storefront pages skip it.
export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/admin/:path*",
    "/login/:path*",
    "/upgrade/:path*",
    "/complete-invitation/:path*",
    "/reset-password/:path*",
    "/forgot-password/:path*",
    "/verify-seller/:path*",
    "/seller-register/:path*",
    "/auth/:path*",
  ],
};

function copyAuthCookies(from: NextResponse, to: NextResponse) {
  const list = from.headers.getSetCookie?.() ?? [];
  if (list.length) {
    for (const c of list) {
      to.headers.append("Set-Cookie", c);
    }
    return to;
  }
  const single = from.headers.get("Set-Cookie");
  if (single) {
    to.headers.append("Set-Cookie", single);
  }
  return to;
}

// Pages that need to know who is logged in (and keep the login fresh).
// Storefront pages don't, so they skip this and start loading straight away.
const AUTH_PREFIXES = [
  "/dashboard",
  "/admin",
  "/login",
  "/upgrade",
  "/complete-invitation",
  "/reset-password",
  "/forgot-password",
  "/verify-seller",
  "/seller-register",
  "/auth",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Homepage: signed-in sellers go straight to their dashboard. Visitors
  // without a login cookie skip the check, so the page stays fast.
  // "/?home=1" always shows the homepage.
  if (pathname === "/") {
    const hasSession = request.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
    if (!hasSession || request.nextUrl.searchParams.has("home")) return NextResponse.next();
  }
  const needsAuth = pathname === "/" || AUTH_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
  if (!needsAuth) {
    // Storefront and other public pages. Unknown store names show the store
    // page's own "not found" screen.
    return NextResponse.next();
  }

  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  let user: { id: string } | null = null;

  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    });

    const {
      data: { user: u },
    } = await supabase.auth.getUser();
    user = u;
  }

  if (pathname === "/") {
    return user ? copyAuthCookies(supabaseResponse, NextResponse.redirect(new URL("/dashboard", request.url))) : supabaseResponse;
  }

  if ((pathname.startsWith("/dashboard") || pathname.startsWith("/admin")) && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return copyAuthCookies(supabaseResponse, NextResponse.redirect(loginUrl));
  }

  if (pathname.startsWith("/login") && user) {
    return copyAuthCookies(
      supabaseResponse,
      NextResponse.redirect(new URL("/dashboard", request.url)),
    );
  }

  return supabaseResponse;
}
