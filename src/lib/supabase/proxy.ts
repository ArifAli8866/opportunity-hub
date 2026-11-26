import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/dashboard", "/onboarding"];
const GUEST_ONLY = ["/login", "/signup"];

function redirectWithCookies(url: URL, source: NextResponse) {
  const redirectRes = NextResponse.redirect(url);
  source.cookies.getAll().forEach((cookie) => {
    redirectRes.cookies.set(cookie);
  });
  redirectRes.headers.set("Cache-Control", "private, no-cache, no-store, must-revalidate");
  return redirectRes;
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  // Logged-out users cannot access protected portal routes.
  if (!user && PROTECTED.some((p) => path.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return redirectWithCookies(url, response);
  }

  // Logged-in users never see the landing page or login/signup again until they log out.
  if (user && (path === "/" || GUEST_ONLY.some((p) => path.startsWith(p)))) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("onboarded")
      .eq("id", user.id)
      .maybeSingle();

    const url = request.nextUrl.clone();
    url.pathname = profile?.onboarded ? "/dashboard" : "/onboarding";
    url.search = "";
    return redirectWithCookies(url, response);
  }

  // Prevent bfcache / browser history cache from showing a stale pre-login landing page after signing in.
  if (path === "/" || GUEST_ONLY.some((p) => path.startsWith(p))) {
    response.headers.set("Cache-Control", "private, no-cache, no-store, must-revalidate");
  }

  return response;
}
