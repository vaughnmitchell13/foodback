"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export function LogoutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function logout() {
    setBusy(true);
    setError(false);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      window.location.replace("/auth/login");
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  return (
    <div>
      <Button onClick={logout} disabled={busy}>{busy ? "Signing out…" : "Log out"}</Button>
      {error && <p role="alert">Couldn’t sign out. Please try again.</p>}
    </div>
  );
}
