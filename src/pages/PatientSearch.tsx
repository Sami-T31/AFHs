import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, SlidersHorizontal, Home, Heart, MapPin, Star, Bed, Shield, Phone, Mail, X, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { SERVICES, AFHHome } from "@/data/mockData";
import { toast } from "sonner";
import { useAFHProfilesListQuery } from "@/features/afh";
import {
  useAddPatientFavoriteMutation,
  usePatientFavoritesQuery,
  usePatientProfileByUserIdQuery,
  useRemovePatientFavoriteMutation,
} from "@/features/favorites";
import { toAuthError, useAuth } from "@/features/auth";
import { normalizeAppError } from "@/lib/backend";
import type { Tables } from "@/integrations/supabase/types";

const DISTANCES = [5, 10, 15, 25, 50];

function mapAFHProfileToHome(profile: Tables<"afh_profiles">, index: number): AFHHome {
  const rating = Number(profile.rating ?? 0);
  const bedsAvailable = profile.beds_available ?? 0;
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
    matchScore: Math.max(50, Math.min(99, Math.round((rating > 0 ? rating * 18 : 65) + Math.min(bedsAvailable, 6) * 3))),
    verified: profile.verified,
    monthlyRate,
    image: "",
    phone: profile.phone ?? "",
    licenseNumber: profile.license_number ?? "",
  };
}

export default function PatientSearch() {
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [maxDistance, setMaxDistance] = useState(50);
  const [bedsOnly, setBedsOnly] = useState(false);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [selectedHome, setSelectedHome] = useState<AFHHome | null>(null);
  const navigate = useNavigate();
  const { signOut, user } = useAuth();
  const { data: liveAFHProfiles = [], isLoading: isHomesLoading } = useAFHProfilesListQuery();
  const { data: patientProfile } = usePatientProfileByUserIdQuery(user?.id);
  const { data: favorites = [], isLoading: isFavoritesLoading } = usePatientFavoritesQuery(patientProfile?.id, Boolean(patientProfile?.id));
  const addFavoriteMutation = useAddPatientFavoriteMutation();
  const removeFavoriteMutation = useRemovePatientFavoriteMutation();

  const homes = useMemo(() => liveAFHProfiles.map(mapAFHProfileToHome), [liveAFHProfiles]);
  const favoriteHomeIds = useMemo(() => new Set(favorites.map((favorite) => favorite.afhProfileId)), [favorites]);

  const filteredHomes = homes
    .filter((h) => {
      if (showFavoritesOnly && !favoriteHomeIds.has(h.id)) return false;
      if (bedsOnly && h.bedsAvailable === 0) return false;
      if (h.distance > maxDistance) return false;
      if (selectedServices.length > 0 && !selectedServices.some(s => h.services.includes(s))) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return h.name.toLowerCase().includes(q) || h.services.some(s => s.toLowerCase().includes(q)) || h.address.toLowerCase().includes(q);
      }
      return true;
    })
    .sort((a, b) => b.rating - a.rating);

  const toggleService = (s: string) =>
    setSelectedServices(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);

  const toggleFavorite = async (id: string) => {
    if (!patientProfile?.id) {
      toast.error("Patient profile missing. Please complete your profile before saving favorites.");
      return;
    }

    const isFavorite = favoriteHomeIds.has(id);
    try {
      if (isFavorite) {
        await removeFavoriteMutation.mutateAsync({ patientProfileId: patientProfile.id, afhProfileId: id });
        toast.success("Removed from saved");
      } else {
        await addFavoriteMutation.mutateAsync({ patientProfileId: patientProfile.id, afhProfileId: id });
        toast.success("Saved to favorites");
      }
    } catch (error) {
      toast.error(normalizeAppError(error, "Unable to update favorites").message);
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
            <Button
              variant={showFavoritesOnly ? "default" : "outline"}
              size="sm"
              className="gap-1.5"
              onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
            >
              <Heart className={`h-3.5 w-3.5 ${showFavoritesOnly ? "fill-current" : ""}`} />
              Saved ({favorites.length})
            </Button>
            <Button variant="ghost" size="sm" onClick={handleLogout}>Log out</Button>
          </div>
        </div>
      </header>

      <div className="container py-6">
        {/* Hero */}
        <div className="text-center mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Find the Right Adult Family Home</h1>
          <p className="mt-2 text-muted-foreground max-w-lg mx-auto">Browse verified homes, compare services, view photos, and contact homes directly. Free for patients and families.</p>
        </div>

        {/* Search */}
        <div className="flex gap-2 mb-4 max-w-2xl mx-auto">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by city, zip code, or services needed..."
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
          <div className="rounded-xl border border-border bg-card p-4 mb-4 max-w-2xl mx-auto animate-fade-in">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-sm text-foreground">Filter Results</h3>
              <Button variant="ghost" size="sm" onClick={() => { setSelectedServices([]); setBedsOnly(false); setMaxDistance(50); }}>
                Clear All
              </Button>
            </div>
            <div className="mb-4">
              <div className="text-xs font-medium text-muted-foreground mb-2">Services Needed</div>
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
        {(selectedServices.length > 0 || bedsOnly || showFavoritesOnly) && (
          <div className="flex flex-wrap gap-1.5 mb-4 max-w-2xl mx-auto">
            {showFavoritesOnly && (
              <Badge variant="default" className="gap-1 cursor-pointer" onClick={() => setShowFavoritesOnly(false)}>
                Saved Only <X className="h-3 w-3" />
              </Badge>
            )}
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

        {/* Results count */}
        <div className="flex items-center justify-between mb-3 max-w-2xl mx-auto">
          <p className="text-sm text-muted-foreground">{filteredHomes.length} homes found</p>
          <Button variant="ghost" size="sm" className="gap-1 text-muted-foreground">
            Sort by: Rating <ChevronDown className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Results */}
        <div className="space-y-3 max-w-2xl mx-auto">
          {isHomesLoading && (
            <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              Loading homes...
            </div>
          )}
          {!isHomesLoading && filteredHomes.map(home => (
            <PatientAFHCard
              key={home.id}
              home={home}
              isFavorite={favoriteHomeIds.has(home.id)}
              onToggleFavorite={() => { void toggleFavorite(home.id); }}
              onSelect={() => setSelectedHome(home)}
              disableFavorite={isFavoritesLoading || addFavoriteMutation.isPending || removeFavoriteMutation.isPending}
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
      </div>

      {/* Detail Modal */}
      {selectedHome && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 p-4" onClick={() => setSelectedHome(null)}>
          <div className="bg-card rounded-2xl border border-border max-w-lg w-full max-h-[80vh] overflow-y-auto shadow-lg" onClick={e => e.stopPropagation()}>
            <div className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-xl font-bold text-foreground">{selectedHome.name}</h2>
                  <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" /> {selectedHome.address}
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setSelectedHome(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="flex items-center gap-4 mb-4">
                <span className="flex items-center gap-1 text-sm">
                  <Star className="h-4 w-4 text-amber-500 fill-amber-500" /> {selectedHome.rating} ({selectedHome.reviewCount} reviews)
                </span>
                {selectedHome.verified && (
                  <Badge variant="success" className="gap-1"><Shield className="h-3 w-3" /> Verified</Badge>
                )}
              </div>

              <div className={`flex items-center gap-1.5 text-sm font-medium mb-4 ${selectedHome.bedsAvailable > 0 ? "text-success" : "text-destructive"}`}>
                <Bed className="h-4 w-4" />
                {selectedHome.bedsAvailable > 0 ? `${selectedHome.bedsAvailable} of ${selectedHome.bedsTotal} beds available` : "No beds currently available"}
              </div>

              <div className="mb-4">
                <h3 className="text-sm font-semibold text-foreground mb-2">Services Offered</h3>
                <div className="flex flex-wrap gap-1.5">
                  {selectedHome.services.map(s => <Badge key={s} variant="service">{s}</Badge>)}
                </div>
              </div>

              <div className="mb-4">
                <h3 className="text-sm font-semibold text-foreground mb-2">Monthly Rate</h3>
                <p className="text-lg font-bold text-foreground">{selectedHome.monthlyRate}<span className="text-sm font-normal text-muted-foreground">/month</span></p>
              </div>

              <div className="mb-4">
                <h3 className="text-sm font-semibold text-foreground mb-2">License</h3>
                <p className="text-sm text-muted-foreground">{selectedHome.licenseNumber}</p>
              </div>

              <div className="flex gap-2 mt-6">
                <Button className="flex-1 gap-1.5" onClick={() => { toast.success(`Calling ${selectedHome.name}...`); }}>
                  <Phone className="h-4 w-4" /> Call
                </Button>
                <Button variant="outline" className="flex-1 gap-1.5" onClick={() => { toast.success("Inquiry sent! They'll respond within 24 hours."); setSelectedHome(null); }}>
                  <Mail className="h-4 w-4" /> Send Inquiry
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => { void toggleFavorite(selectedHome.id); }}
                  disabled={isFavoritesLoading || addFavoriteMutation.isPending || removeFavoriteMutation.isPending}
                >
                  <Heart className={`h-4 w-4 ${favoriteHomeIds.has(selectedHome.id) ? "fill-primary text-primary" : ""}`} />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PatientAFHCard({ home, isFavorite, onToggleFavorite, onSelect, disableFavorite = false }: {
  home: AFHHome;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onSelect: () => void;
  disableFavorite?: boolean;
}) {
  return (
    <div
      className="rounded-xl border border-border bg-card p-5 hover:shadow-md transition-shadow cursor-pointer animate-fade-in"
      onClick={onSelect}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-foreground truncate">{home.name}</h3>
            {home.verified && (
              <Badge variant="success" className="gap-1"><Shield className="h-3 w-3" /> Verified</Badge>
            )}
          </div>
          <div className="flex items-center gap-3 mt-1.5 text-sm text-muted-foreground">
            <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {home.address}</span>
          </div>
          <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" /> {home.rating} ({home.reviewCount})
            </span>
            <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {home.phone}</span>
            <span>{home.distance} mi away</span>
          </div>
        </div>
        <button
          onClick={e => { e.stopPropagation(); onToggleFavorite(); }}
          className="p-2 rounded-lg hover:bg-muted transition-colors"
          disabled={disableFavorite}
        >
          <Heart className={`h-5 w-5 ${isFavorite ? "fill-primary text-primary" : "text-muted-foreground"}`} />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-4">
        <div className={`flex items-center gap-1.5 text-sm font-medium ${home.bedsAvailable > 0 ? "text-success" : "text-destructive"}`}>
          <Bed className="h-4 w-4" />
          {home.bedsAvailable > 0 ? `${home.bedsAvailable} beds available` : "No beds available"}
        </div>
        <span className="text-sm text-muted-foreground">{home.monthlyRate}/mo</span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {home.services.map(s => <Badge key={s} variant="service">{s}</Badge>)}
      </div>
    </div>
  );
}
