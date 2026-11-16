import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { AppNavigation } from "@/components/app-navigation";
import { LogoutButton } from "@/components/logout-button";
import { VerifiedAccount } from "@/components/verified-account";

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <VerifiedAccount>
      <div className="mx-auto max-w-4xl px-4 sm:px-8">
        <header className="space-y-5 border-b pt-6 pb-4">
          <div className="flex items-center justify-between gap-4">
            <Link href="/protected" className="text-2xl font-semibold">
              Foodback
            </Link>
            <LogoutButton />
          </div>
          <Suspense fallback={<p className="text-sm text-muted-foreground">Loading navigation…</p>}>
            <AppNavigation />
          </Suspense>
        </header>
        <main className="space-y-6 py-6">{children}</main>
      </div>
    </VerifiedAccount>
  );
}
