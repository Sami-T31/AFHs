import { supabase } from "@/integrations/supabase/client";
import { normalizeAppError } from "./errors";

export async function getCurrentSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw normalizeAppError(error, "Unable to load current session");
  }
  return data.session;
}

export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) {
    throw normalizeAppError(error, "Unable to load current user");
  }
  return data.user;
}

export async function requireAuthenticatedUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw normalizeAppError(
      { status: 401, message: "Authentication required" },
      "Authentication required"
    );
  }
  return user;
}

