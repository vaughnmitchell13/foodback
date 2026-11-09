import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isVerifiedWmUser } from "@/lib/auth/eligibility";

const publicRoutes = new Set([
  "/auth/login",
  "/auth/sign-up",
  "/auth/sign-up-success",
  "/auth/forgot-password",
  "/auth/confirm",
  "/auth/error",
]);

export async function updateSession(request: NextRequest) {
  if (publicRoutes.has(request.nextUrl.pathname)) return NextResponse.next();

  const pendingCookies: { name: string; value: string; options: CookieOptions }[] = [];
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookies, cacheHeaders) {
          for (const cookie of cookies) {
            request.cookies.set(cookie.name, cookie.value);
            pendingCookies.push(cookie);
          }
          for (const [key, value] of Object.entries(cacheHeaders)) {
            headers.set(key, value);
          }
        },
      },
    },
  );

  // Read the current email and confirmation status from Auth on each protected request.
  const { data: { user }, error } = await supabase.auth.getUser();
  let response: NextResponse;
  if (error || !user) {
    response = NextResponse.redirect(new URL("/auth/login", request.url));
  } else if (!isVerifiedWmUser(user)) {
    response = NextResponse.redirect(new URL("/auth/error?reason=account", request.url));
  } else {
    response = NextResponse.next({ request });
  }

  for (const { name, value, options } of pendingCookies) {
    response.cookies.set(name, value, options);
  }
  headers.forEach((value, key) => response.headers.set(key, value));
  return response;
}
