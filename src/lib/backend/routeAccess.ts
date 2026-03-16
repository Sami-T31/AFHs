import type { AppRole } from "./roles";

const ROLE_ALLOWED_ROUTES: Record<AppRole, readonly string[]> = {
  hospital: ["/hospital"],
  afh_owner: ["/afh"],
  patient: ["/search"],
  pharmacy: ["/pharmacy"],
  admin: ["/hospital", "/afh", "/search", "/pharmacy"],
};

const DEFAULT_DASHBOARD_ROUTE: Record<AppRole, string> = {
  hospital: "/hospital",
  afh_owner: "/afh",
  patient: "/search",
  pharmacy: "/pharmacy",
  admin: "/hospital",
};

export function canRoleAccessRoute(role: AppRole, route: string): boolean {
  const allowed = ROLE_ALLOWED_ROUTES[role];
  return allowed.includes(route);
}

export function dashboardRouteForRole(role: AppRole): string {
  return DEFAULT_DASHBOARD_ROUTE[role];
}

