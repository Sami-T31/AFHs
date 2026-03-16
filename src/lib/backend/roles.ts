export const APP_ROLES = ["hospital", "afh_owner", "patient", "pharmacy", "admin"] as const;

export type AppRole = (typeof APP_ROLES)[number];

export function isAppRole(value: string | null | undefined): value is AppRole {
  return typeof value === "string" && (APP_ROLES as readonly string[]).includes(value);
}

