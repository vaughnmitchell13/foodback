import type { ReactNode } from "react";
import { VerifiedAccount } from "@/components/verified-account";

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return <VerifiedAccount>{children}</VerifiedAccount>;
}
