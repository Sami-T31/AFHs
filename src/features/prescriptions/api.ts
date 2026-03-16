import { supabase } from "@/integrations/supabase/client";
import type { Enums, Tables, TablesInsert } from "@/integrations/supabase/types";
import { assertMaxLength, normalizeAppError } from "@/lib/backend";

export type PrescriptionStatus = Enums<"prescription_status">;
export type PrescriptionPriority = "urgent" | "normal";
export type PharmacyPrescriptionUpdateStatus = Extract<PrescriptionStatus, "processing" | "filled">;
export type PharmacyProfile = Tables<"pharmacy_profiles">;

export interface PharmacyDirectoryListItem {
  id: string;
  pharmacyName: string;
  city: string;
  state: string;
  acceptingNew: boolean;
}

export interface CreatePrescriptionInput {
  hospitalProfileId: string;
  pharmacyProfileId: string;
  referralId?: string | null;
  receivingAfhProfileId?: string | null;
  patientProfileId?: string | null;
  patientDisplayName?: string;
  patientInitials?: string;
  medications: string[];
  notes?: string;
  priority?: PrescriptionPriority;
}

export interface HospitalPrescriptionListItem {
  id: string;
  pharmacyProfileId: string;
  patientName: string;
  patientInitials: string;
  medications: string[];
  notes: string;
  pharmacyName: string;
  receivingAfhName: string;
  priority: PrescriptionPriority;
  status: PrescriptionStatus;
  sentAt: string;
}

export interface PharmacyPrescriptionListItem {
  id: string;
  patientName: string;
  patientInitials: string;
  medications: string[];
  notes: string;
  hospitalName: string;
  receivingAfhName: string;
  priority: PrescriptionPriority;
  status: PrescriptionStatus;
  sentAt: string;
}

interface PharmacyDirectoryQueryRow {
  id: string;
  pharmacy_name: string;
  city: string;
  state: string;
  accepting_new: boolean;
}

interface HospitalPrescriptionQueryRow {
  id: string;
  patient_display_name: string;
  patient_initials: string;
  medication_payload: unknown;
  notes: string;
  status: PrescriptionStatus;
  priority: string;
  sent_at: string;
  pharmacy: {
    id: string;
    pharmacy_name: string;
    city: string;
    state: string;
  } | null;
  receiving_afh: {
    id: string;
    name: string;
  } | null;
}

interface PharmacyPrescriptionQueryRow {
  id: string;
  patient_display_name: string;
  patient_initials: string;
  medication_payload: unknown;
  notes: string;
  status: PrescriptionStatus;
  priority: string;
  sent_at: string;
  hospital: {
    id: string;
    organization_name: string;
  } | null;
  receiving_afh: {
    id: string;
    name: string;
  } | null;
}

function parseMedicationPayload(payload: unknown): string[] {
  if (!Array.isArray(payload)) return [];

  return payload
    .map((item) => {
      if (typeof item === "string") {
        return item.trim();
      }
      if (item && typeof item === "object" && "name" in item && typeof item.name === "string") {
        return item.name.trim();
      }
      return "";
    })
    .filter((item) => item.length > 0);
}

function normalizePriority(value: string | null | undefined): PrescriptionPriority {
  return value === "urgent" ? "urgent" : "normal";
}

export async function listPharmacyDirectory(): Promise<PharmacyDirectoryListItem[]> {
  const { data, error } = await supabase
    .from("pharmacy_profiles")
    .select("id, pharmacy_name, city, state, accepting_new")
    .order("pharmacy_name", { ascending: true });

  if (error) {
    throw normalizeAppError(error, "Unable to load pharmacy directory");
  }

  const rows = (data ?? []) as PharmacyDirectoryQueryRow[];

  return rows.map((row) => ({
    id: row.id,
    pharmacyName: row.pharmacy_name || "Unknown Pharmacy",
    city: row.city || "",
    state: row.state || "",
    acceptingNew: row.accepting_new,
  }));
}

export async function getPharmacyProfileByUserId(userId: string) {
  const { data, error } = await supabase
    .from("pharmacy_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw normalizeAppError(error, "Unable to load pharmacy profile");
  }

  return data;
}

export async function listHospitalPrescriptions(hospitalProfileId: string): Promise<HospitalPrescriptionListItem[]> {
  const { data, error } = await supabase
    .from("prescriptions")
    .select(`
      id,
      patient_display_name,
      patient_initials,
      medication_payload,
      notes,
      status,
      priority,
      sent_at,
      pharmacy:pharmacy_profiles!prescriptions_pharmacy_profile_id_fkey (
        id,
        pharmacy_name,
        city,
        state
      ),
      receiving_afh:afh_profiles!prescriptions_receiving_afh_profile_id_fkey (
        id,
        name
      )
    `)
    .eq("hospital_profile_id", hospitalProfileId)
    .order("sent_at", { ascending: false });

  if (error) {
    throw normalizeAppError(error, "Unable to load hospital prescriptions");
  }

  const rows = (data ?? []) as unknown as HospitalPrescriptionQueryRow[];

  return rows.map((row) => ({
    id: row.id,
    pharmacyProfileId: row.pharmacy?.id || "",
    patientName: row.patient_display_name || row.patient_initials || "Pending Intake",
    patientInitials: row.patient_initials || "TBD",
    medications: parseMedicationPayload(row.medication_payload),
    notes: row.notes || "",
    pharmacyName: row.pharmacy?.pharmacy_name || "Unknown Pharmacy",
    receivingAfhName: row.receiving_afh?.name || "Not linked",
    priority: normalizePriority(row.priority),
    status: row.status,
    sentAt: row.sent_at,
  }));
}

export async function createPrescription(input: CreatePrescriptionInput) {
  assertMaxLength(input.notes, 5000, "Notes");

  const medications = input.medications
    .map((medication) => medication.trim())
    .filter((medication) => medication.length > 0);

  const payload: TablesInsert<"prescriptions"> = {
    referral_id: input.referralId ?? null,
    hospital_profile_id: input.hospitalProfileId,
    pharmacy_profile_id: input.pharmacyProfileId,
    receiving_afh_profile_id: input.receivingAfhProfileId ?? null,
    patient_profile_id: input.patientProfileId ?? null,
    patient_display_name: input.patientDisplayName?.trim() || "Pending Intake",
    patient_initials: input.patientInitials?.trim() || "TBD",
    medication_payload: medications,
    notes: input.notes?.trim() || "",
    priority: input.priority ?? "normal",
    status: "pending",
  };

  const { data, error } = await supabase
    .from("prescriptions")
    .insert(payload)
    .select("*")
    .single();

  if (error) {
    throw normalizeAppError(error, "Unable to create prescription");
  }

  return data;
}

export async function listPharmacyPrescriptions(pharmacyProfileId: string): Promise<PharmacyPrescriptionListItem[]> {
  const { data, error } = await supabase
    .from("prescriptions")
    .select(`
      id,
      patient_display_name,
      patient_initials,
      medication_payload,
      notes,
      status,
      priority,
      sent_at,
      hospital:hospital_profiles!prescriptions_hospital_profile_id_fkey (
        id,
        organization_name
      ),
      receiving_afh:afh_profiles!prescriptions_receiving_afh_profile_id_fkey (
        id,
        name
      )
    `)
    .eq("pharmacy_profile_id", pharmacyProfileId)
    .order("sent_at", { ascending: false });

  if (error) {
    throw normalizeAppError(error, "Unable to load pharmacy prescriptions");
  }

  const rows = (data ?? []) as unknown as PharmacyPrescriptionQueryRow[];

  return rows.map((row) => ({
    id: row.id,
    patientName: row.patient_display_name || row.patient_initials || "Pending Intake",
    patientInitials: row.patient_initials || "TBD",
    medications: parseMedicationPayload(row.medication_payload),
    notes: row.notes || "",
    hospitalName: row.hospital?.organization_name || "Unknown Hospital",
    receivingAfhName: row.receiving_afh?.name || "Not linked",
    priority: normalizePriority(row.priority),
    status: row.status,
    sentAt: row.sent_at,
  }));
}

export async function updatePrescriptionStatus(prescriptionId: string, status: PharmacyPrescriptionUpdateStatus) {
  const { data, error } = await supabase
    .from("prescriptions")
    .update({ status })
    .eq("id", prescriptionId)
    .select("*")
    .single();

  if (error) {
    throw normalizeAppError(error, "Unable to update prescription status");
  }

  return data;
}
