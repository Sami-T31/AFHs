import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesUpdate } from "@/integrations/supabase/types";
import { normalizeAppError } from "@/lib/backend";

export type AppProfile = Tables<"profiles">;

export async function getProfileByUserId(userId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw normalizeAppError(error, "Unable to load profile");
  }

  return data;
}

export async function updateMyProfile(userId: string, updates: TablesUpdate<"profiles">) {
  const payload: TablesUpdate<"profiles"> = { ...updates, user_id: userId };
  const { data, error } = await supabase
    .from("profiles")
    .update(payload)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) {
    throw normalizeAppError(error, "Unable to update profile");
  }

  return data;
}

