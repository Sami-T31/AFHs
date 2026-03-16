import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, SlidersHorizontal, Home, Building2, Bell, Send, Calendar, X, Bed, ChevronDown, Pill, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AFHCard } from "@/components/AFHCard";
import { SERVICES, type AFHHome } from "@/data/mockData";
import { toast } from "sonner";
import { PharmacyTab, AVSTab } from "@/components/hospital/HospitalTabs";
import { normalizeAppError } from "@/lib/backend";
import { useAFHProfilesListQuery } from "@/features/afh";
import { useCreateReferralMutation, useHospitalProfileByUserIdQuery, useSentReferralsQuery } from "@/features/referrals";
import { useAuth } from "@/features/auth";
import type { Tables } from "@/integrations/supabase/types";

type DashboardTab = "search" | "pharmacy" | "avs";

const DISTANCES = [5, 10, 15, 25, 50];

function mapAFHProfileToHome(profile: Tables<"afh_profiles">, index: number): AFHHome {
  const rating = Number(profile.rating ?? 0);
  const bedsAvailable = profile.beds_available ?? 0;
  const baseScore = rating > 0 ? Math.round(rating * 18) : 65;
  const availabilityBoost = Math.min(bedsAvailable, 6) * 3;
  const matchScore = Math.max(50, Math.min(99, baseScore + availabilityBoost));
  const monthlyRate = profile.monthly_rate && profile.monthly_rate > 0
    ? `$${Math.round(profile.monthly_rate).toLocaleString()}`
    : "$0";

  return {
    id: profile.id,
    name: profile.name || "Unnamed AFH",
    address: profile.address ?? "",
    distance: Math.min(50, 3 + index * 2),
    rating,
    reviewCount: profile.review_count ?? 0,
    bedsTotal: profile.beds_total ?? 0,
    bedsAvailable,
    bedsReadyToday: profile.beds_ready_today ?? 0,
    services: profile.services ?? [],
    matchScore,
    verified: profile.verified,
    monthlyRate,
    image: "",
    phone: profile.phone ?? "",
    licenseNumber: profile.license_number ?? "",
  };
}

export default function HospitalDashboard() {
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [maxDistance, setMaxDistance] = useState(50);
  const [bedsOnly, setBedsOnly] = useState(false);
  const [activeTab, setActiveTab] = useState<DashboardTab>("search");
  const navigate = useNavigate();
  const { signOut, user } = useAuth();
  const { data: liveAFHProfiles = [], isLoading: isHomesLoading } = useAFHProfilesListQuery();
  const { data: hospitalProfile } = useHospitalProfileByUserIdQuery(user?.id);
  const { data: sentReferrals = [], isLoading: isSentReferralsLoading } = useSentReferralsQuery(hospitalProfile?.id);
  const createReferralMutation = useCreateReferralMutation();

  const homes = useMemo(() => liveAFHProfiles.map(mapAFHProfileToHome), [liveAFHProfiles]);

  const filteredHomes = homes
    .filter(h => {
      if (bedsOnly && h.bedsAvailable === 0) return false;
      if (h.distance > maxDistance) return false;
      if (selectedServices.length > 0 && !selectedServices.some(s => h.services.includes(s))) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return h.name.toLowerCase().includes(q) || h.services.some(s => s.toLowerCase().includes(q)) || h.address.toLowerCase().includes(q);
      }
      return true;
    })
    .sort((a, b) => b.matchScore - a.matchScore);

  const toggleService = (s: string) =>
    setSelectedServices(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);

  const pendingCount = sentReferrals.filter(r => r.status === "pending").length;
  const repliedCount = sentReferrals.filter(r => r.status !== "pending").length;
  const toursScheduledCount = sentReferrals.filter(r => r.status === "tour_scheduled").length;
  const availableHomesCount = homes.filter(h => h.bedsAvailable > 0).length;

  const handleSendReferral = async (home: AFHHome) => {
    if (!hospitalProfile?.id) {
      toast.error("Hospital profile missing. Please complete your profile before sending referrals.");
      return;
    }

    try {
      const fallbackConditions = home.services.slice(0, 2);
      await createReferralMutation.mutateAsync({
        hospitalProfileId: hospitalProfile.id,
        receivingAfhProfileId: home.id,
        patientDisplayName: "Pending Intake",
        patientInitials: "TBD",
        conditions: selectedServices.length > 0 ? selectedServices : fallbackConditions,
      });

      toast.success(`Referral sent to ${home.name}`, { description: "They'll respond within 24 hours." });
    } catch (error) {
      toast.error(normalizeAppError(error, "Unable to send referral").message);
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

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <header className="border-b border-border bg-card sticky top-0 z-40">
        <div className="container flex h-14 items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-7 w-7 rounded bg-primary flex items-center justify-center">
              <Home className="h-3.5 w-3.5 text-primary-foreground" />
            </div>
            <span className="font-bold text-foreground hidden sm:inline">DischargeLink</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm">
              <Badge variant="status">{pendingCount} pending</Badge>
              <Badge variant="secondary">{repliedCount} replied</Badge>
            </div>
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-4 w-4" />
              {pendingCount > 0 && <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center">{pendingCount}</span>}
            </Button>
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
              <Building2 className="h-4 w-4 text-primary" />
            </div>
            <Button variant="ghost" size="sm" onClick={handleLogout}>Log out</Button>
          </div>
        </div>
      </header>

      {/* Tab Navigation */}
      <div className="border-b border-border bg-card">
        <div className="container flex gap-1 overflow-x-auto">
          {([
            { id: "search" as const, label: "Search", icon: Search },
            { id: "pharmacy" as const, label: "Pharmacy", icon: Pill },
            { id: "avs" as const, label: "AVS Forms", icon: FileText },
          ]).map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <tab.icon className="h-4 w-4" /> {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="container py-6">
        {activeTab === "pharmacy" && <PharmacyTab />}
        {activeTab === "avs" && <AVSTab />}
        {activeTab === "search" && (<>
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Pending Referrals", value: pendingCount, icon: Send, color: "text-primary" },
            { label: "Homes Replied", value: repliedCount, icon: Bell, color: "text-success" },
            { label: "Tours Scheduled", value: toursScheduledCount, icon: Calendar, color: "text-amber-600" },
            { label: "Available Homes", value: availableHomesCount, icon: Bed, color: "text-success" },
          ].map(s => (
            <div key={s.label} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <s.icon className={`h-4 w-4 ${s.color}`} /> {s.label}
              </div>
              <div className="mt-1 text-2xl font-bold text-foreground">{s.value}</div>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="flex gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by services, location, home name..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button variant="outline" className="gap-2" onClick={() => setShowFilters(!showFilters)}>
            <SlidersHorizontal className="h-4 w-4" /> Filters
            {(selectedServices.length > 0 || bedsOnly || maxDistance < 50) && (
              <span className="h-5 w-5 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center">
                {selectedServices.length + (bedsOnly ? 1 : 0) + (maxDistance < 50 ? 1 : 0)}
              </span>
            )}
          </Button>
        </div>

        {/* Filters */}
        {showFilters && (
          <div className="rounded-xl border border-border bg-card p-4 mb-4 animate-fade-in">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-sm text-foreground">Filter Results</h3>
              <Button variant="ghost" size="sm" onClick={() => { setSelectedServices([]); setBedsOnly(false); setMaxDistance(50); }}>
                Clear All
              </Button>
            </div>

            <div className="mb-4">
              <div className="text-xs font-medium text-muted-foreground mb-2">Services</div>
              <div className="flex flex-wrap gap-1.5">
                {SERVICES.map(s => (
                  <button
                    key={s}
                    onClick={() => toggleService(s)}
                    className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                      selectedServices.includes(s)
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-secondary text-muted-foreground border-border hover:border-primary/50"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              <div>
                <div className="text-xs font-medium text-muted-foreground mb-2">Max Distance</div>
                <div className="flex gap-1.5">
                  {DISTANCES.map(d => (
                    <button
                      key={d}
                      onClick={() => setMaxDistance(d)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                        maxDistance === d
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-secondary text-muted-foreground border-border hover:border-primary/50"
                      }`}
                    >
                      {d} mi
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-muted-foreground mb-2">Availability</div>
                <button
                  onClick={() => setBedsOnly(!bedsOnly)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors flex items-center gap-1.5 ${
                    bedsOnly
                      ? "bg-success text-success-foreground border-success"
                      : "bg-secondary text-muted-foreground border-border hover:border-success/50"
                  }`}
                >
                  <Bed className="h-3.5 w-3.5" /> Beds Available Only
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Active filters */}
        {(selectedServices.length > 0 || bedsOnly) && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {selectedServices.map(s => (
              <Badge key={s} variant="default" className="gap-1 cursor-pointer" onClick={() => toggleService(s)}>
                {s} <X className="h-3 w-3" />
              </Badge>
            ))}
            {bedsOnly && (
              <Badge variant="success" className="gap-1 cursor-pointer" onClick={() => setBedsOnly(false)}>
                Beds Only <X className="h-3 w-3" />
              </Badge>
            )}
          </div>
        )}

        {/* Results */}
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm text-muted-foreground">{filteredHomes.length} homes found</p>
          <Button variant="ghost" size="sm" className="gap-1 text-muted-foreground">
            Sort by: Match Score <ChevronDown className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="space-y-3">
          {isHomesLoading && (
            <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              Loading homes...
            </div>
          )}
          {!isHomesLoading && filteredHomes.map(home => (
            <AFHCard
              key={home.id}
              home={home}
              onSendReferral={handleSendReferral}
              disableSendReferral={!hospitalProfile?.id || createReferralMutation.isPending}
            />
          ))}
          {!isHomesLoading && filteredHomes.length === 0 && (
            <div className="rounded-xl border border-border bg-card p-12 text-center">
              <Search className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
              <p className="font-medium text-foreground">No homes match your criteria</p>
              <p className="text-sm text-muted-foreground mt-1">Try adjusting your filters or search terms.</p>
            </div>
          )}
        </div>

        {/* Recent Referrals */}
        <div className="mt-8">
          <h2 className="text-lg font-semibold text-foreground mb-4">Recent Referrals</h2>
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/50">
                  <th className="text-left p-3 font-medium text-muted-foreground">Patient</th>
                  <th className="text-left p-3 font-medium text-muted-foreground hidden sm:table-cell">Home</th>
                  <th className="text-left p-3 font-medium text-muted-foreground hidden md:table-cell">Conditions</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Status</th>
                </tr>
              </thead>
              <tbody>
                {isSentReferralsLoading && (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-muted-foreground">Loading referrals...</td>
                  </tr>
                )}
                {!isSentReferralsLoading && sentReferrals.length === 0 && (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-muted-foreground">No referrals sent yet.</td>
                  </tr>
                )}
                {!isSentReferralsLoading && sentReferrals.map(r => (
                  <tr key={r.id} className="border-b border-border last:border-0 hover:bg-secondary/30 transition-colors">
                    <td className="p-3 font-medium text-foreground">{r.patientInitials}</td>
                    <td className="p-3 text-muted-foreground hidden sm:table-cell">{r.homeName}</td>
                    <td className="p-3 hidden md:table-cell">
                      <div className="flex gap-1 flex-wrap">
                        {r.conditions.length > 0
                          ? r.conditions.map(c => <Badge key={c} variant="service">{c}</Badge>)
                          : <span className="text-muted-foreground">-</span>}
                      </div>
                    </td>
                    <td className="p-3">
                      <Badge variant={
                        r.status === "pending" ? "status" :
                        r.status === "accepted" ? "success" :
                        r.status === "tour_scheduled" ? "default" : "destructive"
                      }>
                        {r.status.replace("_", " ")}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </>)}
      </div>
    </div>
  );
}
