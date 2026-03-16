import { supabase } from "@/integrations/supabase/client";
import type { Enums, Tables, TablesInsert } from "@/integrations/supabase/types";
import { assertMaxLength, normalizeAppError } from "@/lib/backend";

export type ReferralStatus = Enums<"referral_status">;
export type ReferralRecord = Tables<"referrals">;
export type HospitalProfile = Tables<"hospital_profiles">;
export type MutableReferralStatus = Exclude<ReferralStatus, "pending">;

export interface SentReferralListItem {
  id: string;
  patientInitials: string;
  patientDisplayName: string;
  patientProfileId: string | null;
  conditions: string[];
  status: ReferralStatus;
  createdAt: string;
  homeName: string;
  receivingAfhProfileId: string;
}

export interface CreateReferralInput {
  hospitalProfileId: string;
  receivingAfhProfileId: string;
  patientProfileId?: string | null;
  patientDisplayName?: string;
  patientInitials?: string;
  conditions?: string[];
  notes?: string;
}

export interface IncomingReferralListItem {
  id: string;
  hospital: string;
  patientName: string;
  conditions: string[];
  status: ReferralStatus;
  date: string;
  notes?: string;
}

export interface UpdateReferralStatusInput {
  referralId: string;
  status: MutableReferralStatus;
}

interface SentReferralQueryRow {
  id: string;
  patient_display_name: string;
  patient_initials: string;
  patient_profile_id: string | null;
  conditions: string[];
  status: ReferralStatus;
  created_at: string;
  receiving_afh: {
    id: string;
    name: string;
  } | null;
}

interface IncomingReferralQueryRow {
  id: string;
  patient_display_name: string;
  patient_initials: string;
  conditions: string[];
  status: ReferralStatus;
  sent_at: string;
  notes: string;
  hospital: {
    id: string;
    organization_name: string;
  } | null;
}

export async function getHospitalProfileByUserId(userId: string) {
  const { data, error } = await supabase
    .from("hospital_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw normalizeAppError(error, "Unable to load hospital profile");
  }

  return data;
}

export async function listSentReferrals(hospitalProfileId: string): Promise<SentReferralListItem[]> {
  const { data, error } = await supabase
    .from("referrals")
    .select(`
      id,
      patient_display_name,
      patient_initials,
      patient_profile_id,
      conditions,
      status,
      created_at,
      receiving_afh:afh_profiles!referrals_receiving_afh_profile_id_fkey (
        id,
        name
      )
    `)
    .eq("hospital_profile_id", hospitalProfileId)
    .order("created_at", { ascending: false });

  if (error) {
    throw normalizeAppError(error, "Unable to load sent referrals");
  }

  const rows = (data ?? []) as unknown as SentReferralQueryRow[];

  return rows.map((row) => ({
    id: row.id,
    patientInitials: row.patient_initials || "TBD",
    patientDisplayName: row.patient_display_name || "Pending Intake",
    patientProfileId: row.patient_profile_id ?? null,
    conditions: row.conditions ?? [],
    status: row.status,
    createdAt: row.created_at,
    homeName: row.receiving_afh?.name || "Unknown AFH",
    receivingAfhProfileId: row.receiving_afh?.id || "",
  }));
}

export async function createReferral(input: CreateReferralInput) {
  assertMaxLength(input.notes, 5000, "Notes");
  assertMaxLength(input.patientDisplayName, 500, "Patient display name");
  assertMaxLength(input.patientInitials, 20, "Patient initials");

  const conditions = (input.conditions ?? [])
    .map((condition) => condition.trim())
    .filter((condition) => condition.length > 0);

  const payload: TablesInsert<"referrals"> = {
    hospital_profile_id: input.hospitalProfileId,
    receiving_afh_profile_id: input.receivingAfhProfileId,
    patient_profile_id: input.patientProfileId ?? null,
    patient_display_name: input.patientDisplayName?.trim() || "Pending Intake",
    patient_initials: input.patientInitials?.trim() || "TBD",
    conditions,
    notes: input.notes?.trim() || "",
    status: "pending",
  };

  const { data, error } = await supabase
    .from("referrals")
    .insert(payload)
    .select("*")
    .single();

  if (error) {
    throw normalizeAppError(error, "Unable to send referral");
  }

  return data;
}

export async function listIncomingReferrals(receivingAfhProfileId: string): Promise<IncomingReferralListItem[]> {
  const { data, error } = await supabase
    .from("referrals")
    .select(`
      id,
      patient_display_name,
      patient_initials,
      conditions,
      status,
      sent_at,
      notes,
      hospital:hospital_profiles!referrals_hospital_profile_id_fkey (
        id,
        organization_name
      )
    `)
    .eq("receiving_afh_profile_id", receivingAfhProfileId)
    .order("sent_at", { ascending: false });

  if (error) {
    throw normalizeAppError(error, "Unable to load incoming referrals");
  }

  const rows = (data ?? []) as unknown as IncomingReferralQueryRow[];

  return rows.map((row) => ({
    id: row.id,
    hospital: row.hospital?.organization_name || "Unknown Hospital",
    patientName: row.patient_display_name || row.patient_initials || "Pending Intake",
    conditions: row.conditions ?? [],
    status: row.status,
    date: row.sent_at,
    notes: row.notes || undefined,
  }));
}

export async function updateReferralStatus(input: UpdateReferralStatusInput) {
  const { data, error } = await supabase
    .from("referrals")
    .update({ status: input.status })
    .eq("id", input.referralId)
    .select("*")
    .single();

  if (error) {
    throw normalizeAppError(error, "Unable to update referral status");
  }

  return data;
}
