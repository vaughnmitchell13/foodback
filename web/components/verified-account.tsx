import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { isVerifiedWmUser } from "@/lib/auth/eligibility";
import { createClient } from "@/lib/supabase/server";

async function CheckAccount({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/auth/login");
  if (!isVerifiedWmUser(user)) redirect("/auth/error?reason=account");
  return children;
}

export function VerifiedAccount({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p role="status">Checking your account…</p>}>
      <CheckAccount>{children}</CheckAccount>
    </Suspense>
  );
}
