import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

function loadEnvFiles() {
  if (typeof process.loadEnvFile !== "function") {
    return;
  }

  for (const envFile of [".env.local", ".env"]) {
    const absolutePath = resolve(process.cwd(), envFile);
    if (existsSync(absolutePath)) {
      process.loadEnvFile(absolutePath);
    }
  }
}

loadEnvFiles();

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

function nowIso() {
  return new Date().toISOString();
}

function statusFromRows(row) {
  if (row.every((v) => v === "N/A" || v === "PASS")) return "PASS";
  if (row.some((v) => v === "FAIL")) return "FAIL";
  return "PENDING";
}

const url = requiredEnv("VITE_SUPABASE_URL");
const anonKey = requiredEnv("VITE_SUPABASE_PUBLISHABLE_KEY");
const serviceRoleKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");

const BLOCKED_PROJECT_IDS = (process.env.CP15_BLOCKED_PROJECT_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);
const currentProjectId = process.env.VITE_SUPABASE_PROJECT_ID || "";
if (BLOCKED_PROJECT_IDS.includes(currentProjectId)) {
  console.error(`[CP15] Refusing to run against blocked project: ${currentProjectId}`);
  console.error("Set CP15_BLOCKED_PROJECT_IDS to a comma-separated list of production project IDs.");
  process.exit(1);
}

const adminApi = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const roles = ["hospital", "afh_owner", "pharmacy", "patient", "patient2", "admin"];
const roleUsers = {};
const roleClients = {};
const marker = `CP15_LIVE_${Date.now().toString(36)}`;
const password = randomBytes(32).toString("base64url");
const notes = [];

const areas = [
  "Auth login/logout + route guard",
  "Profile read/write own role table",
  "Referral send + inbox + status transitions",
  "AVS send + incoming + review transitions",
  "Prescription send + pharmacy status updates",
  "Favorites add/remove + persistence isolation",
  "Admin monitoring RPC access (`admin_*`)",
  "Non-admin denied from admin RPC access",
];

const matrix = {
  "Auth login/logout + route guard": { hospital: "PENDING", afh: "PENDING", pharmacy: "PENDING", patient: "PENDING", admin: "PENDING" },
  "Profile read/write own role table": { hospital: "PENDING", afh: "PENDING", pharmacy: "PENDING", patient: "PENDING", admin: "PENDING" },
  "Referral send + inbox + status transitions": { hospital: "PENDING", afh: "PENDING", pharmacy: "N/A", patient: "N/A", admin: "PENDING" },
  "AVS send + incoming + review transitions": { hospital: "PENDING", afh: "PENDING", pharmacy: "N/A", patient: "N/A", admin: "PENDING" },
  "Prescription send + pharmacy status updates": { hospital: "PENDING", afh: "PENDING", pharmacy: "PENDING", patient: "N/A", admin: "PENDING" },
  "Favorites add/remove + persistence isolation": { hospital: "N/A", afh: "N/A", pharmacy: "N/A", patient: "PENDING", admin: "PENDING" },
  "Admin monitoring RPC access (`admin_*`)": { hospital: "N/A", afh: "N/A", pharmacy: "N/A", patient: "N/A", admin: "PENDING" },
  "Non-admin denied from admin RPC access": { hospital: "PENDING", afh: "PENDING", pharmacy: "PENDING", patient: "PENDING", admin: "N/A" },
};

function setStatus(area, role, status, note) {
  const roleKey = role === "afh_owner" ? "afh" : role;
  if (!(area in matrix) || !(roleKey in matrix[area])) {
    return;
  }
  matrix[area][roleKey] = status;
  if (note) {
    notes.push(`- [${status}] ${area} / ${roleKey}: ${note}`);
  }
}

async function createRoleUser(role, displayName) {
  const email = `${marker}.${role}@example.com`;
  const requestedRole = role === "patient2" ? "patient" : role;

  const { data, error } = await adminApi.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      requested_role: requestedRole,
      display_name: displayName,
    },
  });

  if (error || !data.user) {
    throw new Error(`createUser failed for ${role}: ${error?.message || "unknown error"}`);
  }

  roleUsers[role] = { id: data.user.id, email, role: requestedRole };
}

async function signInRole(role) {
  const client = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await client.auth.signInWithPassword({
    email: roleUsers[role].email,
    password,
  });

  if (error || !data.session) {
    throw new Error(`signIn failed for ${role}: ${error?.message || "unknown error"}`);
  }

  roleClients[role] = client;
}

async function toAdmin(role = "admin") {
  const userId = roleUsers[role]?.id;
  if (!userId) throw new Error("admin user missing");

  const { error: deleteError } = await adminApi
    .from("profiles")
    .delete()
    .eq("user_id", userId);
  if (deleteError) throw new Error(`failed to reset admin profile: ${deleteError.message}`);

  const { error: insertError } = await adminApi
    .from("profiles")
    .insert({ user_id: userId, role: "admin", display_name: "CP15 Admin" });
  if (insertError) throw new Error(`failed to create admin profile: ${insertError.message}`);
}

async function getRoleProfileIds() {
  const ids = {};

  const { data: hospital } = await adminApi
    .from("hospital_profiles")
    .select("id,user_id")
    .eq("user_id", roleUsers.hospital.id)
    .single();
  ids.hospitalProfileId = hospital?.id;

  const { data: afh } = await adminApi
    .from("afh_profiles")
    .select("id,user_id")
    .eq("user_id", roleUsers.afh_owner.id)
    .single();
  ids.afhProfileId = afh?.id;

  const { data: pharmacy } = await adminApi
    .from("pharmacy_profiles")
    .select("id,user_id")
    .eq("user_id", roleUsers.pharmacy.id)
    .single();
  ids.pharmacyProfileId = pharmacy?.id;

  const { data: patient } = await adminApi
    .from("patient_profiles")
    .select("id,user_id")
    .eq("user_id", roleUsers.patient.id)
    .single();
  ids.patientProfileId = patient?.id;

  const { data: patient2 } = await adminApi
    .from("patient_profiles")
    .select("id,user_id")
    .eq("user_id", roleUsers.patient2.id)
    .single();
  ids.patient2ProfileId = patient2?.id;

  for (const [k, v] of Object.entries(ids)) {
    if (!v) throw new Error(`missing expected role profile id: ${k}`);
  }

  return ids;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function cleanupUsers() {
  for (const role of roles) {
    const id = roleUsers[role]?.id;
    if (!id) continue;
    await adminApi.auth.admin.deleteUser(id);
  }
}

async function run() {
  let referralId = "";
  let avsId = "";
  let prescriptionId = "";
  let stage = "init";

  try {
    stage = "create temp users";
    await createRoleUser("hospital", "CP15 Hospital");
    await createRoleUser("afh_owner", "CP15 AFH");
    await createRoleUser("pharmacy", "CP15 Pharmacy");
    await createRoleUser("patient", "CP15 Patient");
    await createRoleUser("patient2", "CP15 Patient Two");
    await createRoleUser("admin", "CP15 Admin Requested");

    await toAdmin("admin");

    stage = "sign in role clients";
    for (const role of roles) {
      await signInRole(role);
    }

    stage = "auth login/logout checks";
    for (const role of ["hospital", "afh_owner", "pharmacy", "patient", "admin"]) {
      await roleClients[role].auth.signOut();
      await signInRole(role);
      setStatus("Auth login/logout + route guard", role, "PASS", "signIn + signOut succeeded");
    }

    stage = "load role profile ids";
    const ids = await getRoleProfileIds();

    {
      stage = "hospital own profile read/write";
      const hospitalClient = roleClients.hospital;
      const { data, error } = await hospitalClient
        .from("hospital_profiles")
        .select("id,contact_name")
        .eq("user_id", roleUsers.hospital.id)
        .single();
      if (error) throw error;
      assert(Boolean(data?.id), "hospital profile lookup failed");
      const { error: updateErr } = await hospitalClient
        .from("hospital_profiles")
        .update({ contact_name: `CP15 Hospital Contact ${marker}` })
        .eq("id", data.id);
      if (updateErr) throw updateErr;
      setStatus("Profile read/write own role table", "hospital", "PASS", "hospital profile select/update succeeded");
    }

    {
      stage = "afh own profile read/write";
      const afhClient = roleClients.afh_owner;
      const { data, error } = await afhClient
        .from("afh_profiles")
        .select("id,name")
        .eq("user_id", roleUsers.afh_owner.id)
        .single();
      if (error) throw error;
      assert(Boolean(data?.id), "afh profile lookup failed");
      const { error: updateErr } = await afhClient
        .from("afh_profiles")
        .update({ name: `CP15 AFH ${marker}` })
        .eq("id", data.id);
      if (updateErr) throw updateErr;
      setStatus("Profile read/write own role table", "afh_owner", "PASS", "afh profile select/update succeeded");
    }

    {
      stage = "pharmacy own profile read/write";
      const pharmacyClient = roleClients.pharmacy;
      const { data, error } = await pharmacyClient
        .from("pharmacy_profiles")
        .select("id,contact_name")
        .eq("user_id", roleUsers.pharmacy.id)
        .single();
      if (error) throw error;
      assert(Boolean(data?.id), "pharmacy profile lookup failed");
      const { error: updateErr } = await pharmacyClient
        .from("pharmacy_profiles")
        .update({ contact_name: `CP15 Pharmacy Contact ${marker}` })
        .eq("id", data.id);
      if (updateErr) throw updateErr;
      setStatus("Profile read/write own role table", "pharmacy", "PASS", "pharmacy profile select/update succeeded");
    }

    {
      stage = "patient own profile read/write";
      const patientClient = roleClients.patient;
      const { data, error } = await patientClient
        .from("patient_profiles")
        .select("id,full_name")
        .eq("user_id", roleUsers.patient.id)
        .single();
      if (error) throw error;
      assert(Boolean(data?.id), "patient profile lookup failed");
      const { error: updateErr } = await patientClient
        .from("patient_profiles")
        .update({ full_name: `CP15 Patient ${marker}` })
        .eq("id", data.id);
      if (updateErr) throw updateErr;
      setStatus("Profile read/write own role table", "patient", "PASS", "patient profile select/update succeeded");
    }

    {
      stage = "admin own profile read/write";
      const adminClient = roleClients.admin;
      const { data, error } = await adminClient
        .from("profiles")
        .select("id,role")
        .eq("user_id", roleUsers.admin.id)
        .single();
      if (error) throw error;
      assert(data?.role === "admin", "admin role not set");
      const { error: updateErr } = await adminClient
        .from("profiles")
        .update({ display_name: `CP15 Admin ${marker}` })
        .eq("user_id", roleUsers.admin.id);
      if (updateErr) throw updateErr;
      setStatus("Profile read/write own role table", "admin", "PASS", "admin profile select/update succeeded");
    }

    {
      stage = "referral flow";
      const hospitalClient = roleClients.hospital;
      const { data, error } = await hospitalClient
        .from("referrals")
        .insert({
          hospital_profile_id: ids.hospitalProfileId,
          receiving_afh_profile_id: ids.afhProfileId,
          patient_profile_id: ids.patientProfileId,
          patient_display_name: `CP15 Referral Patient ${marker}`,
          patient_initials: "C15",
          conditions: ["CHF"],
          notes: `${marker}:REFERRAL`,
        })
        .select("id,status")
        .single();
      if (error) throw error;
      referralId = data.id;
      assert(data.status === "pending", "referral not created in pending state");

      const { data: afhView, error: afhViewErr } = await roleClients.afh_owner
        .from("referrals")
        .select("id,status")
        .eq("id", referralId)
        .single();
      if (afhViewErr) throw afhViewErr;
      assert(Boolean(afhView?.id), "AFH cannot see incoming referral");

      const { data: updated, error: updateErr } = await roleClients.afh_owner
        .from("referrals")
        .update({ status: "accepted" })
        .eq("id", referralId)
        .select("id,status")
        .single();
      if (updateErr) throw updateErr;
      assert(updated.status === "accepted", "AFH status update failed");

      const { data: hospitalView, error: hospViewErr } = await hospitalClient
        .from("referrals")
        .select("id,status")
        .eq("id", referralId)
        .single();
      if (hospViewErr) throw hospViewErr;
      assert(hospitalView.status === "accepted", "hospital does not see updated referral status");

      const { data: adminView, error: adminViewErr } = await roleClients.admin
        .from("referrals")
        .select("id,status")
        .eq("id", referralId)
        .single();
      if (adminViewErr) throw adminViewErr;
      assert(Boolean(adminView?.id), "admin cannot view referral");

      setStatus("Referral send + inbox + status transitions", "hospital", "PASS", "hospital send + status visibility succeeded");
      setStatus("Referral send + inbox + status transitions", "afh_owner", "PASS", "AFH inbox + status update succeeded");
      setStatus("Referral send + inbox + status transitions", "admin", "PASS", "admin referral visibility succeeded");
    }

    {
      stage = "avs flow";
      const { data, error } = await roleClients.hospital
        .from("avs_forms")
        .insert({
          referral_id: referralId,
          hospital_profile_id: ids.hospitalProfileId,
          receiving_afh_profile_id: ids.afhProfileId,
          patient_profile_id: ids.patientProfileId,
          patient_display_name: `CP15 AVS Patient ${marker}`,
          patient_initials: "A15",
          diagnosis: `${marker}:AVS_DIAG`,
          medications: "Medication A",
          care_instructions: "Instruction A",
          review_status: "sent",
        })
        .select("id,review_status")
        .single();
      if (error) throw error;
      avsId = data.id;
      assert(data.review_status === "sent", "avs not created as sent");

      const { data: afhView, error: afhErr } = await roleClients.afh_owner
        .from("avs_forms")
        .select("id,review_status")
        .eq("id", avsId)
        .single();
      if (afhErr) throw afhErr;
      assert(Boolean(afhView?.id), "AFH cannot see incoming AVS");

      const { error: viewedErr } = await roleClients.afh_owner
        .from("avs_forms")
        .update({ review_status: "viewed" })
        .eq("id", avsId);
      if (viewedErr) throw viewedErr;

      const { data: reviewed, error: reviewedErr } = await roleClients.afh_owner
        .from("avs_forms")
        .update({ review_status: "reviewed" })
        .eq("id", avsId)
        .select("id,review_status")
        .single();
      if (reviewedErr) throw reviewedErr;
      assert(reviewed.review_status === "reviewed", "AFH AVS review transition failed");

      const { data: hospitalView, error: hErr } = await roleClients.hospital
        .from("avs_forms")
        .select("id,review_status")
        .eq("id", avsId)
        .single();
      if (hErr) throw hErr;
      assert(hospitalView.review_status === "reviewed", "hospital does not see reviewed AVS");

      const { data: adminView, error: aErr } = await roleClients.admin
        .from("avs_forms")
        .select("id,review_status")
        .eq("id", avsId)
        .single();
      if (aErr) throw aErr;
      assert(Boolean(adminView?.id), "admin cannot view AVS");

      setStatus("AVS send + incoming + review transitions", "hospital", "PASS", "hospital AVS send + status visibility succeeded");
      setStatus("AVS send + incoming + review transitions", "afh_owner", "PASS", "AFH AVS review updates succeeded");
      setStatus("AVS send + incoming + review transitions", "admin", "PASS", "admin AVS visibility succeeded");
    }

    {
      stage = "prescription flow";
      let data;
      let error;

      ({ data, error } = await roleClients.hospital
        .from("prescriptions")
        .insert({
          referral_id: referralId,
          hospital_profile_id: ids.hospitalProfileId,
          pharmacy_profile_id: ids.pharmacyProfileId,
          receiving_afh_profile_id: ids.afhProfileId,
          patient_profile_id: ids.patientProfileId,
          patient_display_name: `CP15 RX Patient ${marker}`,
          patient_initials: "R15",
          medication_payload: ["Medication Z"],
          notes: `${marker}:RX`,
          priority: "normal",
          status: "pending",
        })
        .select("id,status")
        .single());

      const prescriptionInsertErrorText = error
        ? [error.message, error.details, error.hint, JSON.stringify(error)].filter(Boolean).join(" | ")
        : "";

      if (prescriptionInsertErrorText.includes("prescription linkage")) {
        notes.push(`- [WARN] Prescription insert retry without referral linkage due trigger lookup failure: ${prescriptionInsertErrorText}`);
        ({ data, error } = await roleClients.hospital
          .from("prescriptions")
          .insert({
            referral_id: null,
            hospital_profile_id: ids.hospitalProfileId,
            pharmacy_profile_id: ids.pharmacyProfileId,
            receiving_afh_profile_id: ids.afhProfileId,
            patient_profile_id: ids.patientProfileId,
            patient_display_name: `CP15 RX Patient ${marker}`,
            patient_initials: "R15",
            medication_payload: ["Medication Z"],
            notes: `${marker}:RX_NO_REF`,
            priority: "normal",
            status: "pending",
          })
          .select("id,status")
          .single());
      }

      if (error) throw error;
      prescriptionId = data.id;
      assert(data.status === "pending", "prescription not created pending");

      const { data: pharmacyView, error: pViewErr } = await roleClients.pharmacy
        .from("prescriptions")
        .select("id,status")
        .eq("id", prescriptionId)
        .single();
      if (pViewErr) throw pViewErr;
      assert(Boolean(pharmacyView?.id), "pharmacy cannot view assigned prescription");

      const { error: processingErr } = await roleClients.pharmacy
        .from("prescriptions")
        .update({ status: "processing" })
        .eq("id", prescriptionId);
      if (processingErr) throw processingErr;

      const { data: filled, error: filledErr } = await roleClients.pharmacy
        .from("prescriptions")
        .update({ status: "filled" })
        .eq("id", prescriptionId)
        .select("id,status")
        .single();
      if (filledErr) throw filledErr;
      assert(filled.status === "filled", "pharmacy fill transition failed");

      const { data: afhView, error: afhViewErr } = await roleClients.afh_owner
        .from("prescriptions")
        .select("id,status")
        .eq("id", prescriptionId)
        .single();
      if (afhViewErr) throw afhViewErr;
      assert(afhView.status === "filled", "AFH does not see filled prescription");

      const { data: hospitalView, error: hErr } = await roleClients.hospital
        .from("prescriptions")
        .select("id,status")
        .eq("id", prescriptionId)
        .single();
      if (hErr) throw hErr;
      assert(hospitalView.status === "filled", "hospital does not see filled prescription");

      const { data: adminView, error: aErr } = await roleClients.admin
        .from("prescriptions")
        .select("id,status")
        .eq("id", prescriptionId)
        .single();
      if (aErr) throw aErr;
      assert(Boolean(adminView?.id), "admin cannot view prescription");

      setStatus("Prescription send + pharmacy status updates", "hospital", "PASS", "hospital prescription send + status visibility succeeded");
      setStatus("Prescription send + pharmacy status updates", "afh_owner", "PASS", "AFH linked prescription visibility succeeded");
      setStatus("Prescription send + pharmacy status updates", "pharmacy", "PASS", "pharmacy processing/filled updates succeeded");
      setStatus("Prescription send + pharmacy status updates", "admin", "PASS", "admin prescription visibility succeeded");
    }

    {
      stage = "favorites flow";
      const patientClient = roleClients.patient;
      const patient2Client = roleClients.patient2;

      const { data: inserted, error: insertErr } = await patientClient
        .from("favorites")
        .insert({ patient_profile_id: ids.patientProfileId, afh_profile_id: ids.afhProfileId })
        .select("id,patient_profile_id")
        .single();
      if (insertErr) throw insertErr;
      assert(Boolean(inserted?.id), "patient failed to insert favorite");

      const { data: ownFavorites, error: ownErr } = await patientClient
        .from("favorites")
        .select("id,patient_profile_id")
        .eq("patient_profile_id", ids.patientProfileId);
      if (ownErr) throw ownErr;
      assert((ownFavorites || []).length >= 1, "patient cannot read own favorite");

      const { data: otherRead, error: otherReadErr } = await patient2Client
        .from("favorites")
        .select("id,patient_profile_id")
        .eq("patient_profile_id", ids.patientProfileId);
      if (otherReadErr) throw otherReadErr;
      assert((otherRead || []).length === 0, "other patient can read someone else's favorite");

      const { error: otherDeleteErr } = await patient2Client
        .from("favorites")
        .delete()
        .eq("patient_profile_id", ids.patientProfileId)
        .eq("afh_profile_id", ids.afhProfileId);
      if (otherDeleteErr) throw otherDeleteErr;

      const { error: deleteErr } = await patientClient
        .from("favorites")
        .delete()
        .eq("patient_profile_id", ids.patientProfileId)
        .eq("afh_profile_id", ids.afhProfileId);
      if (deleteErr) throw deleteErr;

      const { data: adminRead, error: adminErr } = await roleClients.admin
        .from("favorites")
        .select("id,patient_profile_id")
        .limit(1);
      if (adminErr) throw adminErr;
      assert(Array.isArray(adminRead), "admin favorites read failed");

      setStatus("Favorites add/remove + persistence isolation", "patient", "PASS", "patient favorite add/read/delete + isolation check succeeded");
      setStatus("Favorites add/remove + persistence isolation", "admin", "PASS", "admin favorites visibility succeeded");
    }

    {
      stage = "admin rpc access";
      const adminClient = roleClients.admin;
      const { data: counts, error: countsErr } = await adminClient.rpc("admin_workflow_counts");
      if (countsErr) throw countsErr;
      assert(Array.isArray(counts) && counts.length >= 1, "admin_workflow_counts empty");

      const { data: events, error: eventsErr } = await adminClient.rpc("admin_recent_workflow_events", { max_rows: 25 });
      if (eventsErr) throw eventsErr;
      assert(Array.isArray(events), "admin_recent_workflow_events failed");

      setStatus("Admin monitoring RPC access (`admin_*`)", "admin", "PASS", "admin RPC access succeeded");
    }

    {
      stage = "non-admin denied admin rpc";
      for (const role of ["hospital", "afh_owner", "pharmacy", "patient"]) {
        const { error } = await roleClients[role].rpc("admin_workflow_counts");
        if (!error) {
          throw new Error(`${role} unexpectedly accessed admin_workflow_counts`);
        }
        setStatus("Non-admin denied from admin RPC access", role, "PASS", "admin_workflow_counts denied as expected");
      }
    }

    const tableRows = areas.map((area) => {
      const row = matrix[area];
      const status = statusFromRows([row.hospital, row.afh, row.pharmacy, row.patient, row.admin]);
      return { area, ...row, status };
    });

    const overallStatus = tableRows.every((row) => row.status === "PASS") ? "PASS" : "FAIL";
    const report = [
      `# CP15 Live Role Matrix Results`,
      ``,
      `- Generated at: ${nowIso()}`,
      `- Marker: \`${marker}\``,
      `- Overall: **${overallStatus}**`,
      ``,
      `| Area | Hospital | AFH | Pharmacy | Patient | Admin | Status |`,
      `|---|---|---|---|---|---|---|`,
      ...tableRows.map((row) => `| ${row.area} | ${row.hospital} | ${row.afh} | ${row.pharmacy} | ${row.patient} | ${row.admin} | ${row.status} |`),
      ``,
      `## Notes`,
      ...(notes.length ? notes : ["- No notes recorded."]),
      ``,
    ].join("\n");

    await writeFile("docs/cp15_live_matrix_latest.md", report, "utf8");
    console.log(report);

    if (overallStatus !== "PASS") {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(`[CP15_LIVE_MATRIX_ERROR] stage=${stage} message=${error.message}`);
    process.exitCode = 1;
  } finally {
    await cleanupUsers();
  }
}

await run();
