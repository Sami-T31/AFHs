import { useMemo, useState } from "react";
import { Pill, FileText, Globe, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth";
import { useHospitalProfileByUserIdQuery, useSentReferralsQuery } from "@/features/referrals";
import { useCreateAvsFormMutation, useHospitalAvsFormsQuery } from "@/features/avs";
import { useCreatePrescriptionMutation, useHospitalPrescriptionsQuery, usePharmacyDirectoryQuery } from "@/features/prescriptions";
import { normalizeAppError } from "@/lib/backend";
import { toast } from "sonner";

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function avsBadgeVariant(status: "draft" | "sent" | "viewed" | "reviewed") {
  if (status === "reviewed") return "success" as const;
  if (status === "viewed") return "default" as const;
  if (status === "sent") return "status" as const;
  return "secondary" as const;
}

function prescriptionBadgeVariant(status: "pending" | "processing" | "filled") {
  if (status === "filled") return "success" as const;
  if (status === "processing") return "default" as const;
  return "status" as const;
}

function parseMedicationText(value: string) {
  return value
    .split(/\n|,/g)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function PharmacyTab() {
  const [selectedReferralId, setSelectedReferralId] = useState("");
  const [selectedPharmacyId, setSelectedPharmacyId] = useState("");
  const [patientName, setPatientName] = useState("");
  const [medicationsText, setMedicationsText] = useState("");
  const [notes, setNotes] = useState("");
  const [priority, setPriority] = useState<"urgent" | "normal">("normal");

  const { user } = useAuth();
  const { data: hospitalProfile } = useHospitalProfileByUserIdQuery(user?.id);
  const { data: sentReferrals = [] } = useSentReferralsQuery(hospitalProfile?.id);
  const { data: pharmacyDirectory = [], isLoading: isPharmacyDirectoryLoading } = usePharmacyDirectoryQuery(Boolean(hospitalProfile?.id));
  const { data: hospitalPrescriptions = [], isLoading: isPrescriptionsLoading } = useHospitalPrescriptionsQuery(
    hospitalProfile?.id,
    Boolean(hospitalProfile?.id)
  );
  const createPrescriptionMutation = useCreatePrescriptionMutation();

  const selectedReferral = useMemo(
    () => sentReferrals.find((referral) => referral.id === selectedReferralId) ?? null,
    [sentReferrals, selectedReferralId]
  );

  const activeScriptsByPharmacy = useMemo(() => {
    return hospitalPrescriptions.reduce<Map<string, number>>((accumulator, prescription) => {
      if (prescription.status === "filled" || !prescription.pharmacyProfileId) return accumulator;
      const count = accumulator.get(prescription.pharmacyProfileId) ?? 0;
      accumulator.set(prescription.pharmacyProfileId, count + 1);
      return accumulator;
    }, new Map<string, number>());
  }, [hospitalPrescriptions]);

  const handleCreatePrescription = async () => {
    if (!hospitalProfile?.id) {
      toast.error("Hospital profile missing. Please complete your profile first.");
      return;
    }
    if (!selectedPharmacyId) {
      toast.error("Select a target pharmacy.");
      return;
    }

    const medications = parseMedicationText(medicationsText);
    if (medications.length === 0) {
      toast.error("Add at least one medication.");
      return;
    }

    try {
      await createPrescriptionMutation.mutateAsync({
        hospitalProfileId: hospitalProfile.id,
        pharmacyProfileId: selectedPharmacyId,
        referralId: selectedReferral?.id ?? null,
        receivingAfhProfileId: selectedReferral?.receivingAfhProfileId ?? null,
        patientProfileId: selectedReferral?.patientProfileId ?? null,
        patientDisplayName: patientName.trim() || selectedReferral?.patientDisplayName || "Pending Intake",
        patientInitials: selectedReferral?.patientInitials || "TBD",
        medications,
        notes,
        priority,
      });

      toast.success("Prescription sent to pharmacy");
      setMedicationsText("");
      setNotes("");
      setPatientName("");
      setPriority("normal");
    } catch (error) {
      toast.error(normalizeAppError(error, "Unable to send prescription").message);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Pharmacy Connections</h2>
        <p className="text-sm text-muted-foreground mt-1">Coordinate medication transfers for discharging patients.</p>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <h3 className="font-semibold text-sm text-foreground">Send Prescription</h3>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Referral (optional)</label>
          <select
            value={selectedReferralId}
            onChange={(event) => setSelectedReferralId(event.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value="">No referral link</option>
            {sentReferrals.map((referral) => (
              <option key={referral.id} value={referral.id}>
                {referral.patientInitials} - {referral.homeName}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Target Pharmacy</label>
          <select
            value={selectedPharmacyId}
            onChange={(event) => setSelectedPharmacyId(event.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value="">Select pharmacy...</option>
            {pharmacyDirectory.map((pharmacy) => (
              <option key={pharmacy.id} value={pharmacy.id}>
                {pharmacy.pharmacyName} ({pharmacy.city}, {pharmacy.state})
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Patient Name (optional)</label>
          <Input
            value={patientName}
            onChange={(event) => setPatientName(event.target.value)}
            placeholder={selectedReferral?.patientDisplayName || "Pending Intake"}
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Medications (newline or comma separated)</label>
          <Textarea
            value={medicationsText}
            onChange={(event) => setMedicationsText(event.target.value)}
            placeholder={"Lisinopril 10mg\nMetformin 500mg"}
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Notes (optional)</label>
          <Textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Pharmacy instructions"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Priority</label>
          <div className="flex gap-2">
            <Button size="sm" variant={priority === "normal" ? "default" : "outline"} onClick={() => setPriority("normal")}>
              Normal
            </Button>
            <Button size="sm" variant={priority === "urgent" ? "destructive" : "outline"} onClick={() => setPriority("urgent")}>
              Urgent
            </Button>
          </div>
        </div>
        <Button
          size="sm"
          className="gap-1"
          onClick={handleCreatePrescription}
          disabled={!hospitalProfile?.id || isPharmacyDirectoryLoading || createPrescriptionMutation.isPending}
        >
          <Pill className="h-3.5 w-3.5" /> Send Prescription
        </Button>
      </div>

      <div className="space-y-3">
        {isPharmacyDirectoryLoading && (
          <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
            Loading pharmacy directory...
          </div>
        )}
        {!isPharmacyDirectoryLoading && pharmacyDirectory.length === 0 && (
          <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
            No pharmacy profiles are available yet.
          </div>
        )}
        {!isPharmacyDirectoryLoading && pharmacyDirectory.map((pharmacy) => {
          const scripts = activeScriptsByPharmacy.get(pharmacy.id) ?? 0;
          return (
            <div key={pharmacy.id} className="rounded-xl border border-border bg-card p-4 flex items-center gap-4">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Pill className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-foreground text-sm">{pharmacy.pharmacyName}</div>
                <div className="text-xs text-muted-foreground">
                  {scripts} active prescriptions
                </div>
              </div>
              <Badge variant={pharmacy.acceptingNew ? "success" : "status"}>
                {pharmacy.acceptingNew ? "Connected" : "Not Accepting"}
              </Badge>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="font-semibold text-sm text-foreground mb-3">Recent Prescription Transfers</h3>
        <div className="space-y-2">
          {isPrescriptionsLoading && (
            <div className="text-sm text-muted-foreground">Loading prescriptions...</div>
          )}
          {!isPrescriptionsLoading && hospitalPrescriptions.length === 0 && (
            <div className="text-sm text-muted-foreground">No prescription transfers sent yet.</div>
          )}
          {!isPrescriptionsLoading && hospitalPrescriptions.map((prescription) => (
            <div key={prescription.id} className="flex items-center gap-3 text-sm p-2 rounded-lg hover:bg-muted/50">
              <span className="font-medium text-foreground w-12">{prescription.patientInitials}</span>
              <span className="flex-1 text-muted-foreground truncate">
                {prescription.medications.join(", ") || "-"}
              </span>
              <span className="text-muted-foreground text-xs hidden sm:inline">{prescription.pharmacyName}</span>
              <Badge variant={prescriptionBadgeVariant(prescription.status)} className="text-xs">
                {prescription.status.charAt(0).toUpperCase() + prescription.status.slice(1)}
              </Badge>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AVSTab() {
  const [selectedReferralId, setSelectedReferralId] = useState("");
  const [patientName, setPatientName] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [medications, setMedications] = useState("");
  const [careInstructions, setCareInstructions] = useState("");

  const { user } = useAuth();
  const { data: hospitalProfile } = useHospitalProfileByUserIdQuery(user?.id);
  const { data: sentReferrals = [] } = useSentReferralsQuery(hospitalProfile?.id);
  const { data: avsForms = [], isLoading: isAvsLoading } = useHospitalAvsFormsQuery(hospitalProfile?.id, Boolean(hospitalProfile?.id));
  const createAvsFormMutation = useCreateAvsFormMutation();

  const selectedReferral = useMemo(
    () => sentReferrals.find((referral) => referral.id === selectedReferralId) ?? null,
    [sentReferrals, selectedReferralId]
  );

  const handleCreateAvs = async () => {
    if (!hospitalProfile?.id) {
      toast.error("Hospital profile missing. Please complete your profile first.");
      return;
    }
    if (!selectedReferral) {
      toast.error("Select a referral to attach this AVS form.");
      return;
    }
    if (!selectedReferral.receivingAfhProfileId) {
      toast.error("Selected referral is missing receiving AFH context.");
      return;
    }
    if (!diagnosis.trim() || !medications.trim() || !careInstructions.trim()) {
      toast.error("Diagnosis, medications, and care instructions are required.");
      return;
    }

    try {
      await createAvsFormMutation.mutateAsync({
        referralId: selectedReferral.id,
        hospitalProfileId: hospitalProfile.id,
        receivingAfhProfileId: selectedReferral.receivingAfhProfileId,
        patientProfileId: selectedReferral.patientProfileId,
        patientDisplayName: patientName.trim() || selectedReferral.patientDisplayName || "Pending Intake",
        patientInitials: selectedReferral.patientInitials || "TBD",
        diagnosis,
        medications,
        careInstructions,
      });

      toast.success("AVS form sent");
      setDiagnosis("");
      setMedications("");
      setCareInstructions("");
      setPatientName("");
    } catch (error) {
      toast.error(normalizeAppError(error, "Unable to create AVS form").message);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">After Visit Summary (AVS)</h2>
        <p className="text-sm text-muted-foreground mt-1">Generate and share discharge forms with receiving AFHs.</p>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <h3 className="font-semibold text-sm text-foreground">Create AVS Form</h3>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Referral</label>
          <select
            value={selectedReferralId}
            onChange={(event) => setSelectedReferralId(event.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value="">Select referral...</option>
            {sentReferrals.map((referral) => (
              <option key={referral.id} value={referral.id}>
                {referral.patientInitials} - {referral.homeName}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Patient Name (optional)</label>
          <Input
            value={patientName}
            onChange={(event) => setPatientName(event.target.value)}
            placeholder="Pending Intake"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Diagnosis</label>
          <Textarea
            value={diagnosis}
            onChange={(event) => setDiagnosis(event.target.value)}
            placeholder="Primary and secondary diagnoses"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Medications</label>
          <Textarea
            value={medications}
            onChange={(event) => setMedications(event.target.value)}
            placeholder="Medication list and dosing notes"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Care Instructions</label>
          <Textarea
            value={careInstructions}
            onChange={(event) => setCareInstructions(event.target.value)}
            placeholder="Discharge care instructions for the receiving AFH"
          />
        </div>
        <Button
          size="sm"
          className="gap-1"
          onClick={handleCreateAvs}
          disabled={!hospitalProfile?.id || createAvsFormMutation.isPending}
        >
          <FileText className="h-3.5 w-3.5" /> Send AVS
        </Button>
      </div>

      <div className="space-y-3">
        {isAvsLoading && (
          <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
            Loading AVS forms...
          </div>
        )}
        {!isAvsLoading && avsForms.length === 0 && (
          <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
            No AVS forms sent yet.
          </div>
        )}
        {!isAvsLoading && avsForms.map((avs) => (
          <div key={avs.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="font-medium text-foreground text-sm">Patient {avs.patientName}</div>
                <div className="text-xs text-muted-foreground">{formatDate(avs.sentAt)}</div>
              </div>
              <Badge variant={avsBadgeVariant(avs.status)}>{avs.status}</Badge>
            </div>
            <div className="space-y-2 text-sm">
              <div className="rounded-lg bg-muted p-2.5">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Diagnoses: </span>
                <span className="text-foreground">{avs.diagnosis || "-"}</span>
              </div>
              <div className="rounded-lg bg-muted p-2.5">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Medications: </span>
                <span className="text-foreground">{avs.medications || "-"}</span>
              </div>
              <div className="rounded-lg bg-muted p-2.5">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Care Instructions: </span>
                <span className="text-foreground">{avs.careInstructions || "-"}</span>
              </div>
              <div className="rounded-lg bg-muted p-2.5">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Receiving AFH: </span>
                <span className="text-foreground">{avs.receivingAfhName}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StateResourcesTab() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">State Resources</h2>
        <p className="text-sm text-muted-foreground mt-1">License verification and inspection data from state registries.</p>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {[
          { title: "WA DSHS AFH Locator", desc: "Search the official Washington DSHS database for licensed Adult Family Homes.", url: "https://fortress.wa.gov/dshs/adsaapps/lookup/AFHAdvLookup.aspx" },
          { title: "License Lookup", desc: "Verify any AFH license status, expiration dates, and ownership info.", url: "https://fortress.wa.gov/dshs/adsaapps/lookup/AFHAdvLookup.aspx" },
          { title: "Inspection Reports", desc: "View state inspection results, violations, and corrective actions.", url: "https://fortress.wa.gov/dshs/adsaapps/lookup/AFHAdvLookup.aspx" },
        ].map((r, i) => (
          <div key={i} className="rounded-xl border border-border bg-card p-5">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center mb-3">
              <Globe className="h-5 w-5 text-primary" />
            </div>
            <h3 className="font-semibold text-foreground text-sm mb-1">{r.title}</h3>
            <p className="text-xs text-muted-foreground mb-3">{r.desc}</p>
            <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              <ExternalLink className="h-3 w-3" /> Open State Website
            </a>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="font-semibold text-sm text-foreground mb-3">Quick License Check</h3>
        <div className="space-y-2">
          {[
            { home: "Evergreen Family Home", license: "AFH-20231456", status: "Active", expires: "Dec 2026" },
            { home: "Cascade Care Residence", license: "AFH-20220987", status: "Active", expires: "Sep 2026" },
            { home: "Puget Sound Elder Home", license: "AFH-20210345", status: "Active", expires: "Jun 2026" },
            { home: "Harbor View Family Care", license: "AFH-20240123", status: "Pending Renewal", expires: "Apr 2026" },
          ].map((l, i) => (
            <div key={i} className="flex items-center gap-3 text-sm p-2 rounded-lg hover:bg-muted/50">
              <span className="font-medium text-foreground flex-1">{l.home}</span>
              <span className="text-muted-foreground text-xs hidden sm:inline">{l.license}</span>
              <span className="text-muted-foreground text-xs hidden md:inline">Exp: {l.expires}</span>
              <Badge variant={l.status === "Active" ? "success" : "status"} className="text-xs">{l.status}</Badge>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
