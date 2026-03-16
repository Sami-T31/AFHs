import { supabase } from "@/integrations/supabase/client";
import type { Enums, TablesInsert } from "@/integrations/supabase/types";
import { assertMaxLength, normalizeAppError } from "@/lib/backend";

export type AvsFormStatus = Enums<"avs_form_status">;
export type IncomingAvsUpdateStatus = Extract<AvsFormStatus, "viewed" | "reviewed">;

export interface CreateAvsFormInput {
  hospitalProfileId: string;
  receivingAfhProfileId: string;
  referralId?: string | null;
  patientProfileId?: string | null;
  patientDisplayName?: string;
  patientInitials?: string;
  diagnosis: string;
  medications: string;
  careInstructions: string;
}

export interface HospitalAvsFormListItem {
  id: string;
  patientName: string;
  patientInitials: string;
  diagnosis: string;
  medications: string;
  careInstructions: string;
  receivingAfhName: string;
  status: AvsFormStatus;
  sentAt: string;
}

export interface IncomingAvsFormListItem {
  id: string;
  patientName: string;
  patientInitials: string;
  diagnosis: string;
  medications: string;
  careInstructions: string;
  hospitalName: string;
  status: AvsFormStatus;
  sentAt: string;
}

interface HospitalAvsFormQueryRow {
  id: string;
  patient_display_name: string;
  patient_initials: string;
  diagnosis: string;
  medications: string;
  care_instructions: string;
  review_status: AvsFormStatus;
  sent_at: string;
  receiving_afh: {
    id: string;
    name: string;
  } | null;
}

interface IncomingAvsFormQueryRow {
  id: string;
  patient_display_name: string;
  patient_initials: string;
  diagnosis: string;
  medications: string;
  care_instructions: string;
  review_status: AvsFormStatus;
  sent_at: string;
  hospital: {
    id: string;
    organization_name: string;
  } | null;
}

export async function listHospitalAvsForms(hospitalProfileId: string): Promise<HospitalAvsFormListItem[]> {
  const { data, error } = await supabase
    .from("avs_forms")
    .select(`
      id,
      patient_display_name,
      patient_initials,
      diagnosis,
      medications,
      care_instructions,
      review_status,
      sent_at,
      receiving_afh:afh_profiles!avs_forms_receiving_afh_profile_id_fkey (
        id,
        name
      )
    `)
    .eq("hospital_profile_id", hospitalProfileId)
    .order("sent_at", { ascending: false });

  if (error) {
    throw normalizeAppError(error, "Unable to load AVS forms");
  }

  const rows = (data ?? []) as unknown as HospitalAvsFormQueryRow[];

  return rows.map((row) => ({
    id: row.id,
    patientName: row.patient_display_name || row.patient_initials || "Pending Intake",
    patientInitials: row.patient_initials || "TBD",
    diagnosis: row.diagnosis || "",
    medications: row.medications || "",
    careInstructions: row.care_instructions || "",
    receivingAfhName: row.receiving_afh?.name || "Unknown AFH",
    status: row.review_status,
    sentAt: row.sent_at,
  }));
}

export async function createAvsForm(input: CreateAvsFormInput) {
  assertMaxLength(input.diagnosis, 5000, "Diagnosis");
  assertMaxLength(input.medications, 5000, "Medications");
  assertMaxLength(input.careInstructions, 10000, "Care instructions");

  const payload: TablesInsert<"avs_forms"> = {
    referral_id: input.referralId ?? null,
    hospital_profile_id: input.hospitalProfileId,
    receiving_afh_profile_id: input.receivingAfhProfileId,
    patient_profile_id: input.patientProfileId ?? null,
    patient_display_name: input.patientDisplayName?.trim() || "Pending Intake",
    patient_initials: input.patientInitials?.trim() || "TBD",
    diagnosis: input.diagnosis.trim(),
    medications: input.medications.trim(),
    care_instructions: input.careInstructions.trim(),
    review_status: "sent",
  };

  const { data, error } = await supabase
    .from("avs_forms")
    .insert(payload)
    .select("*")
    .single();

  if (error) {
    throw normalizeAppError(error, "Unable to create AVS form");
  }

  return data;
}

export async function listIncomingAvsForms(receivingAfhProfileId: string): Promise<IncomingAvsFormListItem[]> {
  const { data, error } = await supabase
    .from("avs_forms")
    .select(`
      id,
      patient_display_name,
      patient_initials,
      diagnosis,
      medications,
      care_instructions,
      review_status,
      sent_at,
      hospital:hospital_profiles!avs_forms_hospital_profile_id_fkey (
        id,
        organization_name
      )
    `)
    .eq("receiving_afh_profile_id", receivingAfhProfileId)
    .order("sent_at", { ascending: false });

  if (error) {
    throw normalizeAppError(error, "Unable to load incoming AVS forms");
  }

  const rows = (data ?? []) as unknown as IncomingAvsFormQueryRow[];

  return rows.map((row) => ({
    id: row.id,
    patientName: row.patient_display_name || row.patient_initials || "Pending Intake",
    patientInitials: row.patient_initials || "TBD",
    diagnosis: row.diagnosis || "",
    medications: row.medications || "",
    careInstructions: row.care_instructions || "",
    hospitalName: row.hospital?.organization_name || "Unknown Hospital",
    status: row.review_status,
    sentAt: row.sent_at,
  }));
}

export async function updateIncomingAvsStatus(avsFormId: string, status: IncomingAvsUpdateStatus) {
  const { data, error } = await supabase
    .from("avs_forms")
    .update({ review_status: status })
    .eq("id", avsFormId)
    .select("*")
    .single();

  if (error) {
    throw normalizeAppError(error, "Unable to update AVS review status");
  }

  return data;
}
