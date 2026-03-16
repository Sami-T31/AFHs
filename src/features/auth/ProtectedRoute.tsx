import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import { dashboardRouteForRole } from "@/lib/backend";
import type { AppRole } from "@/lib/backend";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: AppRole[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading session...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    if (!role) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <p className="text-sm text-muted-foreground">Loading profile...</p>
        </div>
      );
    }

    if (!allowedRoles.includes(role)) {
      return <Navigate to={dashboardRouteForRole(role)} replace />;
    }
  }

  return <>{children}</>;
}
