import { supabase } from "@/integrations/supabase/client";
import { normalizeAppError } from "@/lib/backend";

export interface AdminWorkflowCounts {
  generatedAt: string;
  profilesTotal: number;
  hospitalProfilesTotal: number;
  afhProfilesTotal: number;
  pharmacyProfilesTotal: number;
  patientProfilesTotal: number;
  referralsPending: number;
  referralsAccepted: number;
  referralsDeclined: number;
  referralsTourScheduled: number;
  avsSent: number;
  avsViewed: number;
  avsReviewed: number;
  prescriptionsPending: number;
  prescriptionsProcessing: number;
  prescriptionsFilled: number;
  favoritesTotal: number;
}

export interface AdminWorkflowEvent {
  workflowType: "referral" | "avs_form" | "prescription";
  workflowId: string;
  status: string;
  statusChangedAt: string;
  sentAt: string;
  patientDisplayName: string;
  patientInitials: string;
  hospitalName: string;
  afhName: string;
  pharmacyName: string;
  priority: string;
}

interface AdminWorkflowCountsRow {
  generated_at: string;
  profiles_total: number;
  hospital_profiles_total: number;
  afh_profiles_total: number;
  pharmacy_profiles_total: number;
  patient_profiles_total: number;
  referrals_pending: number;
  referrals_accepted: number;
  referrals_declined: number;
  referrals_tour_scheduled: number;
  avs_sent: number;
  avs_viewed: number;
  avs_reviewed: number;
  prescriptions_pending: number;
  prescriptions_processing: number;
  prescriptions_filled: number;
  favorites_total: number;
}

interface AdminWorkflowEventRow {
  workflow_type: "referral" | "avs_form" | "prescription";
  workflow_id: string;
  status: string;
  status_changed_at: string;
  sent_at: string;
  patient_display_name: string;
  patient_initials: string;
  hospital_name: string | null;
  afh_name: string | null;
  pharmacy_name: string | null;
  priority: string | null;
}

export async function getAdminWorkflowCounts(): Promise<AdminWorkflowCounts> {
  const { data, error } = await supabase.rpc("admin_workflow_counts");

  if (error) {
    throw normalizeAppError(error, "Unable to load admin workflow counts");
  }

  const row = ((data ?? [])[0] ?? null) as AdminWorkflowCountsRow | null;
  if (!row) {
    return {
      generatedAt: new Date().toISOString(),
      profilesTotal: 0,
      hospitalProfilesTotal: 0,
      afhProfilesTotal: 0,
      pharmacyProfilesTotal: 0,
      patientProfilesTotal: 0,
      referralsPending: 0,
      referralsAccepted: 0,
      referralsDeclined: 0,
      referralsTourScheduled: 0,
      avsSent: 0,
      avsViewed: 0,
      avsReviewed: 0,
      prescriptionsPending: 0,
      prescriptionsProcessing: 0,
      prescriptionsFilled: 0,
      favoritesTotal: 0,
    };
  }

  return {
    generatedAt: row.generated_at,
    profilesTotal: row.profiles_total,
    hospitalProfilesTotal: row.hospital_profiles_total,
    afhProfilesTotal: row.afh_profiles_total,
    pharmacyProfilesTotal: row.pharmacy_profiles_total,
    patientProfilesTotal: row.patient_profiles_total,
    referralsPending: row.referrals_pending,
    referralsAccepted: row.referrals_accepted,
    referralsDeclined: row.referrals_declined,
    referralsTourScheduled: row.referrals_tour_scheduled,
    avsSent: row.avs_sent,
    avsViewed: row.avs_viewed,
    avsReviewed: row.avs_reviewed,
    prescriptionsPending: row.prescriptions_pending,
    prescriptionsProcessing: row.prescriptions_processing,
    prescriptionsFilled: row.prescriptions_filled,
    favoritesTotal: row.favorites_total,
  };
}

export async function listAdminWorkflowEvents(maxRows = 100): Promise<AdminWorkflowEvent[]> {
  const safeMaxRows = Math.max(1, Math.min(maxRows, 500));
  const { data, error } = await supabase.rpc("admin_recent_workflow_events", { max_rows: safeMaxRows });

  if (error) {
    throw normalizeAppError(error, "Unable to load admin workflow events");
  }

  const rows = (data ?? []) as AdminWorkflowEventRow[];

  return rows.map((row) => ({
    workflowType: row.workflow_type,
    workflowId: row.workflow_id,
    status: row.status,
    statusChangedAt: row.status_changed_at,
    sentAt: row.sent_at,
    patientDisplayName: row.patient_display_name || "",
    patientInitials: row.patient_initials || "",
    hospitalName: row.hospital_name || "",
    afhName: row.afh_name || "",
    pharmacyName: row.pharmacy_name || "",
    priority: row.priority || "",
  }));
}

export async function runCp14Seed(resetExisting = false) {
  const { data, error } = await supabase.rpc("seed_cp14_demo_data", { reset_existing: resetExisting });

  if (error) {
    throw normalizeAppError(error, "Unable to run CP14 demo seed");
  }

  return data;
}
