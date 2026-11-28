import { Suspense, type ReactNode } from "react";
import { AppNavigation } from "@/components/app-navigation";
import { FoodbackWordmark } from "@/components/foodback-wordmark";
import { LogoutButton } from "@/components/logout-button";
import { VerifiedAccount } from "@/components/verified-account";
import styles from "@/components/app-shell.module.css";

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <VerifiedAccount>
      <header className={styles.header}>
        <div className={`${styles.bar} ${styles.withNavigation}`}>
          <Suspense fallback={<p role="status" className={styles.navigationStatus}>Loading navigation…</p>}>
            <AppNavigation />
          </Suspense>
          <FoodbackWordmark />
          <div className={styles.account}>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className={`${styles.content} space-y-6`}>{children}</main>
    </VerifiedAccount>
  );
}
