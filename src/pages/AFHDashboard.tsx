import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Home, Bed, Inbox, CheckCircle2, XCircle, Bell, Settings, Eye, PenSquare, Users, Globe, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { AFHProfileEditor } from "@/components/AFHProfileEditor";
import { StateResourcesTab } from "@/components/hospital/HospitalTabs";
import { useIncomingAvsFormsQuery, useUpdateIncomingAvsStatusMutation } from "@/features/avs";
import { useAFHProfileByUserIdQuery, useUpsertAFHProfileMutation } from "@/features/afh";
import { useAuth } from "@/features/auth";
import { normalizeAppError } from "@/lib/backend";
import { useIncomingReferralsQuery, useUpdateReferralStatusMutation } from "@/features/referrals";
import type { AvsFormStatus } from "@/features/avs";

function formatLeadDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function avsBadgeVariant(status: AvsFormStatus) {
  if (status === "reviewed") return "success" as const;
  if (status === "viewed") return "default" as const;
  if (status === "sent") return "newLead" as const;
  return "secondary" as const;
}

function avsStatusLabel(status: AvsFormStatus) {
  if (status === "sent") return "New";
  if (status === "viewed") return "Viewed";
  if (status === "reviewed") return "Reviewed";
  return "Draft";
}

export default function AFHDashboard() {
  const [activeTab, setActiveTab] = useState<"leads" | "beds" | "patients" | "profile" | "state">("leads");
  const navigate = useNavigate();
  const { signOut, user } = useAuth();
  const { data: afhProfile, refetch: refetchAfhProfile } = useAFHProfileByUserIdQuery(user?.id);
  const upsertAFHProfileMutation = useUpsertAFHProfileMutation(user?.id);
  const { data: leads = [], isLoading: isLeadsLoading } = useIncomingReferralsQuery(afhProfile?.id);
  const updateReferralStatusMutation = useUpdateReferralStatusMutation();
  const { data: incomingAvsForms = [], isLoading: isIncomingAvsLoading } = useIncomingAvsFormsQuery(afhProfile?.id, Boolean(afhProfile?.id));
  const updateIncomingAvsStatusMutation = useUpdateIncomingAvsStatusMutation();
  const bedsTotal = Math.max(0, afhProfile?.beds_total ?? 0);
  const bedsAvailable = Math.max(0, Math.min(afhProfile?.beds_available ?? 0, bedsTotal));
  const bedsReadyToday = Math.max(0, Math.min(afhProfile?.beds_ready_today ?? 0, bedsAvailable));

  const newLeadCount = leads.filter(l => l.status === "pending").length;
  const newAvsCount = incomingAvsForms.filter((form) => form.status === "sent").length;
  const reviewedAvsCount = incomingAvsForms.filter((form) => form.status === "reviewed").length;

  const handleAccept = async (id: string) => {
    try {
      await updateReferralStatusMutation.mutateAsync({ referralId: id, status: "accepted" });
      toast.success("Lead accepted! Tour scheduling sent.");
    } catch (error) {
      toast.error(normalizeAppError(error, "Unable to accept referral").message);
    }
  };

  const handleDecline = async (id: string) => {
    try {
      await updateReferralStatusMutation.mutateAsync({ referralId: id, status: "declined" });
      toast.info("Lead declined.");
    } catch (error) {
      toast.error(normalizeAppError(error, "Unable to decline referral").message);
    }
  };

  const handleMarkAvsViewed = async (avsFormId: string) => {
    try {
      await updateIncomingAvsStatusMutation.mutateAsync({ avsFormId, status: "viewed" });
      toast.success("AVS marked as viewed");
    } catch (error) {
      toast.error(normalizeAppError(error, "Unable to mark AVS as viewed").message);
    }
  };

  const handleMarkAvsReviewed = async (avsFormId: string) => {
    try {
      await updateIncomingAvsStatusMutation.mutateAsync({ avsFormId, status: "reviewed" });
      toast.success("AVS marked as reviewed");
    } catch (error) {
      toast.error(normalizeAppError(error, "Unable to mark AVS as reviewed").message);
    }
  };

  const updateBedAvailability = async (
    updates: { bedsAvailable?: number; bedsReadyToday?: number },
    successMessage: string
  ) => {
    if (!afhProfile) {
      toast.error("Complete your profile before managing beds.");
      return;
    }

    const nextBedsAvailable = Math.max(
      0,
      Math.min(updates.bedsAvailable ?? bedsAvailable, bedsTotal)
    );
    const nextBedsReadyToday = Math.max(
      0,
      Math.min(updates.bedsReadyToday ?? bedsReadyToday, nextBedsAvailable)
    );

    try {
      await upsertAFHProfileMutation.mutateAsync({
        profileId: afhProfile.id,
        name: afhProfile.name,
        description: afhProfile.description ?? "",
        address: afhProfile.address ?? "",
        phone: afhProfile.phone ?? "",
        license_number: afhProfile.license_number ?? "",
        monthly_rate: afhProfile.monthly_rate ?? 0,
        services: afhProfile.services ?? [],
        beds_total: bedsTotal,
        beds_available: nextBedsAvailable,
        beds_ready_today: nextBedsReadyToday,
      });
      toast.success(successMessage);
    } catch (error) {
      toast.error(normalizeAppError(error, "Unable to update bed availability").message);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      toast.success("Signed out");
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(normalizeAppError(error, "Sign out failed").message);
    }
  };

  const tabs = [
    { id: "leads" as const, label: "Lead Inbox", icon: Inbox, badge: newLeadCount },
    { id: "beds" as const, label: "Bed Management", icon: Bed, badge: 0 },
    { id: "patients" as const, label: "Patients", icon: Users, badge: newAvsCount },
    { id: "state" as const, label: "State Resources", icon: Globe, badge: 0 },
    { id: "profile" as const, label: "My Settings", icon: Settings, badge: 0 },
  ];

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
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
              {newLeadCount > 0 && <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center">{newLeadCount}</span>}
            </Button>
            <div className="h-8 w-8 rounded-full bg-success/10 flex items-center justify-center">
              <Home className="h-4 w-4 text-success" />
            </div>
            <Button variant="ghost" size="sm" onClick={handleLogout}>Log out</Button>
          </div>
        </div>
      </header>

      {/* Desktop tabs */}
      <div className="hidden md:block border-b border-border bg-card">
        <div className="container flex gap-1 overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
              {tab.badge ? <Badge variant="newLead">{tab.badge}</Badge> : null}
            </button>
          ))}
        </div>
      </div>

      <div className="container py-6">
        {/* Bed Status Command Center - shown on leads & beds tabs */}
        {(activeTab === "leads" || activeTab === "beds") && (
          <div className="rounded-xl border border-border bg-card p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Bed Availability</h2>
                <p className="text-sm text-muted-foreground">Live status visible to hospitals</p>
              </div>
              <Badge variant="success" className="gap-1"><Eye className="h-3 w-3" /> Live</Badge>
            </div>

            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="rounded-lg bg-secondary p-4 text-center">
                <div className="text-3xl font-extrabold text-foreground">{bedsTotal}</div>
                <div className="text-xs text-muted-foreground mt-1">Total Beds</div>
              </div>
              <div className="rounded-lg bg-success/10 p-4 text-center">
                <div className="text-3xl font-extrabold text-success">{bedsAvailable}</div>
                <div className="text-xs text-muted-foreground mt-1">Available</div>
              </div>
              <div className="rounded-lg bg-primary/10 p-4 text-center">
                <div className="text-3xl font-extrabold text-primary">{bedsReadyToday}</div>
                <div className="text-xs text-muted-foreground mt-1">Ready Today</div>
              </div>
            </div>

            {!afhProfile && (
              <p className="text-xs text-muted-foreground mb-3">
                Complete your profile in Settings to enable bed availability updates.
              </p>
            )}

            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => updateBedAvailability({ bedsAvailable: bedsAvailable + 1 }, "Bed availability updated")}
                disabled={upsertAFHProfileMutation.isPending || !afhProfile || bedsAvailable >= bedsTotal}
              >
                + Add Bed
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => updateBedAvailability({ bedsAvailable: bedsAvailable - 1 }, "Bed availability updated")}
                disabled={upsertAFHProfileMutation.isPending || !afhProfile || bedsAvailable <= 0}
              >
                − Remove Bed
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => updateBedAvailability({ bedsReadyToday: bedsReadyToday + 1 }, "Ready today updated")}
                disabled={upsertAFHProfileMutation.isPending || !afhProfile || bedsReadyToday >= bedsAvailable}
              >
                + Ready Today
              </Button>
            </div>
          </div>
        )}

        {/* Lead Inbox */}
        {activeTab === "leads" && (
          <div className="space-y-3 animate-fade-in">
            {isLeadsLoading && (
              <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                Loading referrals...
              </div>
            )}
            {!isLeadsLoading && leads.length === 0 && (
              <div className="rounded-xl border border-border bg-card p-12 text-center">
                <Inbox className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                <p className="font-medium text-foreground">No leads yet</p>
                <p className="text-sm text-muted-foreground mt-1">New referrals from hospitals will appear here.</p>
              </div>
            )}
            {!isLeadsLoading && leads.map(lead => (
              <div key={lead.id} className="rounded-xl border border-border bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-foreground">{lead.hospital}</h3>
                      {lead.status === "pending" && <Badge variant="newLead">New</Badge>}
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5">Patient: {lead.patientName}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {lead.conditions.map(c => <Badge key={c} variant="service">{c}</Badge>)}
                    </div>
                    {lead.notes && <p className="text-sm text-muted-foreground mt-2 italic">"{lead.notes}"</p>}
                    <p className="text-xs text-muted-foreground mt-2">{formatLeadDate(lead.date)}</p>
                  </div>
                  {lead.status === "pending" && (
                    <div className="flex gap-2 flex-shrink-0">
                      <Button size="sm" className="gap-1" onClick={() => handleAccept(lead.id)} disabled={updateReferralStatusMutation.isPending}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Accept
                      </Button>
                      <Button size="sm" variant="outline" className="gap-1" onClick={() => handleDecline(lead.id)} disabled={updateReferralStatusMutation.isPending}>
                        <XCircle className="h-3.5 w-3.5" /> Decline
                      </Button>
                    </div>
                  )}
                  {lead.status === "accepted" && <Badge variant="success">Accepted</Badge>}
                  {lead.status === "declined" && <Badge variant="destructive">Declined</Badge>}
                  {lead.status === "tour_scheduled" && <Badge variant="default">Tour Scheduled</Badge>}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Beds Tab */}
        {activeTab === "beds" && (
          <div className="animate-fade-in">
            <div className="rounded-xl border border-border bg-card p-6">
              <h3 className="font-semibold text-foreground mb-4">Bed Status Overview</h3>
              <div className="space-y-3">
                {Array.from({ length: bedsTotal }, (_, i) => {
                  const occupied = i >= bedsAvailable;
                  const ready = !occupied && i < bedsReadyToday;
                  return (
                    <div key={i} className="flex items-center justify-between rounded-lg border border-border p-4">
                      <div className="flex items-center gap-3">
                        <Bed className={`h-5 w-5 ${occupied ? "text-muted-foreground" : ready ? "text-success" : "text-primary"}`} />
                        <div>
                          <div className="font-medium text-foreground">Bed {i + 1}</div>
                          <div className="text-xs text-muted-foreground">{occupied ? "Occupied" : ready ? "Ready Today" : "Available"}</div>
                        </div>
                      </div>
                      <Badge variant={occupied ? "secondary" : ready ? "success" : "match"}>{occupied ? "Occupied" : ready ? "Ready" : "Open"}</Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Patients Tab - AVS Forms received from hospitals */}
        {activeTab === "patients" && (
          <div className="space-y-4 animate-fade-in">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Patient Records</h2>
              <p className="text-sm text-muted-foreground mt-1">After Visit Summaries (AVS) received from hospitals for your incoming patients.</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-border bg-card p-4 text-center">
                <div className="text-2xl font-bold text-foreground">{incomingAvsForms.length}</div>
                <div className="text-xs text-muted-foreground mt-1">Total Patients</div>
              </div>
              <div className="rounded-xl border border-border bg-card p-4 text-center">
                <div className="text-2xl font-bold text-primary">{newAvsCount}</div>
                <div className="text-xs text-muted-foreground mt-1">New Forms</div>
              </div>
              <div className="rounded-xl border border-border bg-card p-4 text-center">
                <div className="text-2xl font-bold text-success">{reviewedAvsCount}</div>
                <div className="text-xs text-muted-foreground mt-1">Reviewed</div>
              </div>
            </div>

            <div className="space-y-3">
              {isIncomingAvsLoading && (
                <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                  Loading AVS forms...
                </div>
              )}
              {!isIncomingAvsLoading && incomingAvsForms.length === 0 && (
                <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                  No AVS forms received yet.
                </div>
              )}
              {!isIncomingAvsLoading && incomingAvsForms.map(avs => (
                <div key={avs.id} className="rounded-xl border border-border bg-card p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <FileText className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <div className="font-semibold text-foreground">Patient {avs.patientName}</div>
                        <div className="text-xs text-muted-foreground">From: {avs.hospitalName} · {formatLeadDate(avs.sentAt)}</div>
                      </div>
                    </div>
                    <Badge variant={avsBadgeVariant(avs.status)}>{avsStatusLabel(avs.status)}</Badge>
                  </div>

                  <div className="space-y-2">
                    <div className="rounded-lg bg-muted p-3">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Diagnoses</span>
                      <p className="text-sm text-foreground mt-0.5">{avs.diagnosis || "-"}</p>
                    </div>
                    <div className="rounded-lg bg-muted p-3">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Medications</span>
                      <p className="text-sm text-foreground mt-0.5">{avs.medications || "-"}</p>
                    </div>
                    <div className="rounded-lg bg-muted p-3">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Care Instructions</span>
                      <p className="text-sm text-foreground mt-0.5">{avs.careInstructions || "-"}</p>
                    </div>
                  </div>

                  <div className="flex gap-2 mt-3">
                    {avs.status === "sent" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1"
                        onClick={() => handleMarkAvsViewed(avs.id)}
                        disabled={updateIncomingAvsStatusMutation.isPending}
                      >
                        <Eye className="h-3.5 w-3.5" /> Mark Viewed
                      </Button>
                    )}
                    {avs.status !== "reviewed" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1"
                        onClick={() => handleMarkAvsReviewed(avs.id)}
                        disabled={updateIncomingAvsStatusMutation.isPending}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark Reviewed
                      </Button>
                    )}
                    <Button size="sm" variant="outline" className="gap-1">
                      <FileText className="h-3.5 w-3.5" /> Print
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === "profile" && (
          <div className="animate-fade-in">
            <div className="rounded-xl border border-border bg-card p-6">
              <div className="flex items-center gap-3 mb-6">
                <PenSquare className="h-5 w-5 text-primary" />
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Edit Your Profile</h2>
                  <p className="text-sm text-muted-foreground">Photos and details visible to hospitals searching for homes</p>
                </div>
              </div>
              <AFHProfileEditor
                key={afhProfile?.id ?? "new-afh-profile"}
                profileId={afhProfile?.id}
                userId={user?.id}
                initialData={{
                  name: afhProfile?.name ?? "",
                  description: afhProfile?.description ?? "",
                  address: afhProfile?.address ?? "",
                  phone: afhProfile?.phone ?? "",
                  license_number: afhProfile?.license_number ?? "",
                  monthly_rate: afhProfile?.monthly_rate ?? 0,
                  services: afhProfile?.services ?? [],
                }}
                onSave={() => {
                  void refetchAfhProfile();
                }}
              />
            </div>
          </div>
        )}

        {/* State Resources Tab */}
        {activeTab === "state" && (
          <div className="animate-fade-in">
            <StateResourcesTab />
          </div>
        )}
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 border-t border-border bg-card z-50">
        <div className="flex">
          {([
            { id: "leads" as const, label: "Leads", icon: Inbox, badge: newLeadCount },
            { id: "beds" as const, label: "Beds", icon: Bed, badge: 0 },
            { id: "patients" as const, label: "Patients", icon: Users, badge: newAvsCount },
            { id: "state" as const, label: "State", icon: Globe, badge: 0 },
            { id: "profile" as const, label: "Settings", icon: Settings, badge: 0 },
          ]).map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex flex-col items-center gap-1 py-3 text-xs font-medium transition-colors relative ${
                activeTab === tab.id ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <tab.icon className="h-5 w-5" />
              {tab.label}
              {tab.badge ? (
                <span className="absolute top-2 right-1/4 h-4 w-4 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
