import { createClient } from "@/lib/supabase/server";
import { isVerifiedWmUser } from "@/lib/auth/eligibility";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  let destination = "/auth/error";

  if (tokenHash && (type === "email" || type === "signup" || type === "recovery")) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error && data.session) {
      if (isVerifiedWmUser(data.user)) {
        destination = type === "recovery" ? "/auth/update-password" : "/protected";
      } else {
        await supabase.auth.signOut({ scope: "local" });
        destination = "/auth/error?reason=account";
      }
    }
  }

  // Keep the browser on the origin that received the session cookie, including
  // when the app is behind a proxy or running on a loopback alias.
  return new Response(null, {
    status: 303,
    headers: {
      Location: destination,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
