import { supabase } from "../../../lib/supabase/client";

export function entrarComPasskeyLogin(signal: AbortSignal) {
  return supabase.auth.signInWithPasskey({ options: { signal } });
}
