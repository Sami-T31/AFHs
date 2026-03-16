import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { normalizeAppError } from "@/lib/backend";

export interface PatientFavoriteListItem {
  id: string;
  patientProfileId: string;
  afhProfileId: string;
  createdAt: string;
}

interface PatientFavoriteQueryRow {
  id: string;
  patient_profile_id: string;
  afh_profile_id: string;
  created_at: string;
}

export async function getPatientProfileByUserId(userId: string) {
  const { data, error } = await supabase
    .from("patient_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw normalizeAppError(error, "Unable to load patient profile");
  }

  return data;
}

export async function listPatientFavorites(patientProfileId: string): Promise<PatientFavoriteListItem[]> {
  const { data, error } = await supabase
    .from("favorites")
    .select("id, patient_profile_id, afh_profile_id, created_at")
    .eq("patient_profile_id", patientProfileId)
    .order("created_at", { ascending: false });

  if (error) {
    throw normalizeAppError(error, "Unable to load favorites");
  }

  const rows = (data ?? []) as PatientFavoriteQueryRow[];

  return rows.map((row) => ({
    id: row.id,
    patientProfileId: row.patient_profile_id,
    afhProfileId: row.afh_profile_id,
    createdAt: row.created_at,
  }));
}

export async function addPatientFavorite(patientProfileId: string, afhProfileId: string) {
  const payload: TablesInsert<"favorites"> = {
    patient_profile_id: patientProfileId,
    afh_profile_id: afhProfileId,
  };

  const { error } = await supabase
    .from("favorites")
    .upsert(payload, { onConflict: "patient_profile_id,afh_profile_id", ignoreDuplicates: true });

  if (error) {
    throw normalizeAppError(error, "Unable to save favorite");
  }
}

export async function removePatientFavorite(patientProfileId: string, afhProfileId: string) {
  const { error } = await supabase
    .from("favorites")
    .delete()
    .eq("patient_profile_id", patientProfileId)
    .eq("afh_profile_id", afhProfileId);

  if (error) {
    throw normalizeAppError(error, "Unable to remove favorite");
  }
}
