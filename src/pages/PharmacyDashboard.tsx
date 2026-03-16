import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Home, Pill, Bell, CheckCircle2, Clock, Package, FileText, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { usePharmacyPrescriptionsQuery, usePharmacyProfileByUserIdQuery, useUpdatePrescriptionStatusMutation } from "@/features/prescriptions";
import { toAuthError, useAuth } from "@/features/auth";
import { normalizeAppError } from "@/lib/backend";

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export default function PharmacyDashboard() {
  const [activeFilter, setActiveFilter] = useState<"all" | "pending" | "processing" | "filled">("all");
  const navigate = useNavigate();
  const { signOut, user } = useAuth();
  const { data: pharmacyProfile } = usePharmacyProfileByUserIdQuery(user?.id);
  const { data: prescriptions = [], isLoading: isPrescriptionsLoading } = usePharmacyPrescriptionsQuery(
    pharmacyProfile?.id,
    Boolean(pharmacyProfile?.id)
  );
  const updatePrescriptionStatusMutation = useUpdatePrescriptionStatusMutation();

  const filtered = useMemo(
    () => (activeFilter === "all" ? prescriptions : prescriptions.filter((prescription) => prescription.status === activeFilter)),
    [activeFilter, prescriptions]
  );
  const pendingCount = prescriptions.filter(p => p.status === "pending").length;
  const processingCount = prescriptions.filter(p => p.status === "processing").length;
  const filledCount = prescriptions.filter(p => p.status === "filled").length;

  const handleStatusChange = async (id: string, newStatus: "processing" | "filled") => {
    try {
      await updatePrescriptionStatusMutation.mutateAsync({ prescriptionId: id, status: newStatus });
      toast.success(newStatus === "processing" ? "Prescription marked as processing" : "Prescription marked as filled — notification sent to hospital & AFH");
    } catch (error) {
      toast.error(normalizeAppError(error, "Unable to update prescription status").message);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      toast.success("Signed out");
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(toAuthError(error).message);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-40">
        <div className="container flex h-14 items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-7 w-7 rounded bg-primary flex items-center justify-center">
              <Home className="h-3.5 w-3.5 text-primary-foreground" />
            </div>
            <span className="font-bold text-foreground hidden sm:inline">DischargeLink</span>
          </Link>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-4 w-4" />
              {pendingCount > 0 && <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center">{pendingCount}</span>}
            </Button>
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
              <Pill className="h-4 w-4 text-primary" />
            </div>
            <Button variant="ghost" size="sm" onClick={handleLogout}>Log out</Button>
          </div>
        </div>
      </header>

      <div className="container py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Pharmacy Portal</h1>
          <p className="text-sm text-muted-foreground mt-1">Manage prescriptions sent by hospitals for discharging patients.</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Total Scripts", value: prescriptions.length, icon: FileText, color: "text-foreground" },
            { label: "Pending", value: pendingCount, icon: Clock, color: "text-amber-600" },
            { label: "Processing", value: processingCount, icon: Package, color: "text-primary" },
            { label: "Filled", value: filledCount, icon: CheckCircle2, color: "text-success" },
          ].map(s => (
            <div key={s.label} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <s.icon className={`h-4 w-4 ${s.color}`} /> {s.label}
              </div>
              <div className="mt-1 text-2xl font-bold text-foreground">{s.value}</div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex gap-2 mb-4">
          {([
            { id: "all" as const, label: "All" },
            { id: "pending" as const, label: `Pending (${pendingCount})` },
            { id: "processing" as const, label: `Processing (${processingCount})` },
            { id: "filled" as const, label: `Filled (${filledCount})` },
          ]).map(f => (
            <button
              key={f.id}
              onClick={() => setActiveFilter(f.id)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium border transition-colors ${
                activeFilter === f.id
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-secondary text-muted-foreground border-border hover:border-primary/50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Prescription List */}
        <div className="space-y-3">
          {filtered.map(rx => (
            <div key={rx.id} className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-3">
                  <div className={`h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    rx.status === "pending" ? "bg-amber-100 dark:bg-amber-900/30" : rx.status === "processing" ? "bg-primary/10" : "bg-success/10"
                  }`}>
                    <Pill className={`h-5 w-5 ${
                      rx.status === "pending" ? "text-amber-600" : rx.status === "processing" ? "text-primary" : "text-success"
                    }`} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">Patient {rx.patientInitials}</span>
                      {rx.priority === "urgent" && <Badge variant="destructive" className="text-xs">Urgent</Badge>}
                    </div>
                    <div className="text-xs text-muted-foreground">{formatDate(rx.sentAt)}</div>
                  </div>
                </div>
                <Badge variant={rx.status === "pending" ? "status" : rx.status === "processing" ? "default" : "success"}>
                  {rx.status.charAt(0).toUpperCase() + rx.status.slice(1)}
                </Badge>
              </div>

              <div className="space-y-2 mb-3">
                <div className="rounded-lg bg-muted p-3">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Medications</span>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {rx.medications.map(med => (
                      <Badge key={med} variant="service">{med}</Badge>
                    ))}
                  </div>
                </div>
                <div className="flex gap-4 text-sm">
                  <div className="rounded-lg bg-muted p-3 flex-1">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">From Hospital</span>
                    <p className="text-foreground mt-0.5 flex items-center gap-1"><Building2 className="h-3.5 w-3.5" /> {rx.hospitalName}</p>
                  </div>
                  <div className="rounded-lg bg-muted p-3 flex-1">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Delivering To</span>
                    <p className="text-foreground mt-0.5 flex items-center gap-1"><Home className="h-3.5 w-3.5" /> {rx.receivingAfhName}</p>
                  </div>
                </div>
              </div>

              {rx.status !== "filled" && (
                <div className="flex gap-2">
                  {rx.status === "pending" && (
                    <Button
                      size="sm"
                      className="gap-1"
                      onClick={() => handleStatusChange(rx.id, "processing")}
                      disabled={updatePrescriptionStatusMutation.isPending}
                    >
                      <Package className="h-3.5 w-3.5" /> Start Processing
                    </Button>
                  )}
                  {rx.status === "processing" && (
                    <Button
                      size="sm"
                      className="gap-1"
                      onClick={() => handleStatusChange(rx.id, "filled")}
                      disabled={updatePrescriptionStatusMutation.isPending}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Mark Filled
                    </Button>
                  )}
                </div>
              )}
            </div>
          ))}

          {isPrescriptionsLoading && (
            <div className="rounded-xl border border-border bg-card p-12 text-center">
              <Pill className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
              <p className="font-medium text-foreground">Loading prescriptions...</p>
            </div>
          )}

          {!isPrescriptionsLoading && !pharmacyProfile?.id && (
            <div className="rounded-xl border border-border bg-card p-12 text-center">
              <Pill className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
              <p className="font-medium text-foreground">Pharmacy profile not found</p>
              <p className="text-sm text-muted-foreground mt-1">Complete your pharmacy profile to receive prescriptions.</p>
            </div>
          )}

          {!isPrescriptionsLoading && Boolean(pharmacyProfile?.id) && filtered.length === 0 && (
            <div className="rounded-xl border border-border bg-card p-12 text-center">
              <Pill className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
              <p className="font-medium text-foreground">No prescriptions found</p>
              <p className="text-sm text-muted-foreground mt-1">Prescriptions sent by hospitals will appear here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
