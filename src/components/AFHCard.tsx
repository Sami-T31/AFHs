import { AFHHome } from "@/data/mockData";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Star, MapPin, Bed, Shield, Phone, Send } from "lucide-react";

interface AFHCardProps {
  home: AFHHome;
  onSendReferral?: (home: AFHHome) => void;
  onSelect?: (home: AFHHome) => void;
  disableSendReferral?: boolean;
}

export function AFHCard({ home, onSendReferral, onSelect, disableSendReferral = false }: AFHCardProps) {
  return (
    <div
      className="rounded-xl border border-border bg-card p-5 hover:shadow-md transition-shadow cursor-pointer animate-fade-in"
      onClick={() => onSelect?.(home)}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-foreground truncate">{home.name}</h3>
            {home.verified && (
              <Badge variant="success" className="gap-1">
                <Shield className="h-3 w-3" /> Verified
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-3 mt-1.5 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {home.distance} mi
            </span>
            <span className="flex items-center gap-1">
              <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" /> {home.rating} ({home.reviewCount})
            </span>
            <span className="flex items-center gap-1">
              <Phone className="h-3.5 w-3.5" /> {home.phone}
            </span>
          </div>
        </div>
        <Badge variant="match" className="text-sm whitespace-nowrap">
          {home.matchScore}% match
        </Badge>
      </div>

      <div className="mt-3 flex items-center gap-4">
        <div className={`flex items-center gap-1.5 text-sm font-medium ${home.bedsAvailable > 0 ? "text-success" : "text-destructive"}`}>
          <Bed className="h-4 w-4" />
          {home.bedsAvailable > 0
            ? `${home.bedsAvailable}/${home.bedsTotal} beds available`
            : "No beds available"}
          {home.bedsReadyToday > 0 && (
            <span className="text-muted-foreground font-normal">
              · {home.bedsReadyToday} ready today
            </span>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {home.services.map(s => (
          <Badge key={s} variant="service">{s}</Badge>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{home.monthlyRate}/mo</span>
        <Button
          size="sm"
          className="gap-1.5"
          disabled={disableSendReferral}
          onClick={(e) => { e.stopPropagation(); onSendReferral?.(home); }}
        >
          <Send className="h-3.5 w-3.5" /> Send Referral
        </Button>
      </div>
    </div>
  );
}
