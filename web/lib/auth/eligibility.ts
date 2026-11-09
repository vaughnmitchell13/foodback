import type { User } from "@supabase/supabase-js";

export function hasWmEmail(email?: string | null) {
  return typeof email === "string" && /^[^@\s]+@wm\.edu$/i.test(email);
}

export function isVerifiedWmUser(user: User | null) {
  return Boolean(
    user && !user.is_anonymous && user.email_confirmed_at && hasWmEmail(user.email),
  );
}
