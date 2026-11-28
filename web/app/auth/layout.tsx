import type { ReactNode } from "react";
import { FoodbackWordmark } from "@/components/foodback-wordmark";
import styles from "@/components/app-shell.module.css";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className={styles.auth}>
      <header className={styles.header}>
        <div className={styles.bar}><FoodbackWordmark /></div>
      </header>
      {children}
    </div>
  );
}
