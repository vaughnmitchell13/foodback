import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isVerifiedWmUser } from "@/lib/auth/eligibility";
import { createClient } from "@/lib/supabase/server";

type Props = { searchParams: Promise<{ token_hash?: string | string[]; type?: string | string[] }> };

async function ConfirmationForm({ searchParams }: Props) {
  const { token_hash: tokenHash, type } = await searchParams;
  if (typeof tokenHash !== "string" || !tokenHash ||
      (type !== "recovery" && type !== "signup" && type !== "email")) {
    redirect("/auth/error");
  }
  const otp = { token_hash: tokenHash, type } as const;
  const recovery = type === "recovery";

  // Email clients may preview this page. Only a submitted form redeems the one-time link.
  async function confirm() {
    "use server";
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp(otp);
    if (error || !data.session) redirect("/auth/error");
    if (!isVerifiedWmUser(data.user)) {
      await supabase.auth.signOut({ scope: "local" });
      redirect("/auth/error?reason=account");
    }
    redirect(recovery ? "/auth/update-password" : "/protected");
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-2xl">{recovery ? "Reset your password" : "Confirm your email"}</CardTitle>
        <CardDescription>
          {recovery ? "Continue to choose a new Foodback password." : "Confirm this email address to sign in to Foodback."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={confirm}>
          <Button type="submit">{recovery ? "Continue to password reset" : "Confirm email address"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function Page({ searchParams }: Props) {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Suspense fallback={<p role="status">Opening your email link…</p>}>
        <ConfirmationForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
