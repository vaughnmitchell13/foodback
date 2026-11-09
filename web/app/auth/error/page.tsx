import Link from "next/link";
import { Suspense } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Props = { searchParams: Promise<{ reason?: string }> };

async function ErrorMessage({ searchParams }: Props) {
  const { reason } = await searchParams;
  return (
    <p>
      {reason === "account"
        ? "Foodback requires a verified @wm.edu email address."
        : "This email link is invalid or has expired. Request a new link and try again."}
    </p>
  );
}

export default function Page({ searchParams }: Props) {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Card className="max-w-sm">
        <CardHeader><CardTitle>Unable to continue</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm">
          <Suspense><ErrorMessage searchParams={searchParams} /></Suspense>
          <Link href="/auth/login" className="block underline">Return to login</Link>
          <Link href="/auth/forgot-password" className="block underline">Request a password reset</Link>
        </CardContent>
      </Card>
    </main>
  );
}
