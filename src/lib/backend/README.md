# Backend Access Conventions

This folder defines the shared client-side conventions for Supabase-backed data access.

## Goals
- Keep auth/session logic centralized.
- Keep role/route authorization checks centralized.
- Keep query key naming consistent for TanStack Query.
- Keep error normalization consistent across modules.

## Structure
- `auth.ts`: Supabase auth/session helper functions.
- `roles.ts`: shared app role constants and type guards.
- `routeAccess.ts`: role-to-route access checks and default dashboard routes.
- `queryKeys.ts`: canonical query-key factory.
- `errors.ts`: normalized app error shape from Supabase/auth errors.
- `index.ts`: re-export entrypoint for easier imports.

## Feature Module Convention
For each domain (`profiles`, `referrals`, `avs`, `prescriptions`, etc.), create:
- `src/features/<domain>/api.ts` for raw Supabase queries/mutations
- `src/features/<domain>/queries.ts` for TanStack query wrappers
- `src/features/<domain>/types.ts` for domain-specific types

Use this order when wiring UI:
1. Build/verify `api.ts`
2. Add query/mutation wrappers
3. Replace mock usage in the smallest possible UI surface

