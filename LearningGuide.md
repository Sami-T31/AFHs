# DischargeLink Backend Learning Guide

## Purpose
This guide explains what we are building, why each backend decision exists, and how you can verify progress yourself as checkpoints are completed.

## How To Use This Guide
- Read this file before each checkpoint.
- Follow the same checkpoint number as `checklist.md`.
- After each completed checkpoint, update this file first with what changed and how to verify it.

## Current Checkpoint
- **CP09 - Prescriptions Workflow**
- **Status:** NOT STARTED

## Repo Baseline (What Exists Right Now)
- Frontend routes are already present: `/`, `/login`, `/signup`, `/hospital`, `/afh`, `/search`, `/pharmacy`.
- Most dashboard data is still mock data from `src/data/mockData.ts`, with referral send/inbox workflows now wired to backend.
- Supabase auth flows are wired for real signup/login/session/logout.
- Existing backend schema includes:
  - `afh_profiles`
  - `afh_photos`
  - `profiles`
  - `hospital_profiles`
  - `pharmacy_profiles`
  - `patient_profiles`
  - `referrals`
  - `avs_forms`
  - storage bucket `afh-photos`
  - shared trigger/policy helper functions

---

## Core Concepts (Beginner-Friendly)

### Supabase Auth
Supabase Auth handles identity: signup, login, session tokens, and logout. It tells us *who* the user is (`auth.users.id`), but not their business role behavior by itself.

### `auth.users` vs App Profile Tables
- `auth.users` is managed by Supabase and stores login identity.
- App tables like `profiles`, `hospital_profiles`, and `pharmacy_profiles` store business data and role metadata.
- We link app data to `auth.users.id` through `user_id`.

### RLS (Row Level Security)
RLS is PostgreSQL security at row level. It decides which rows a user can read/write, based on policies and current auth context (`auth.uid()`).

### Policies
Policies are the rules behind RLS. Example: "User can update only rows where `user_id = auth.uid()`." We will define explicit policies per table and role.

### Storage Buckets
Supabase Storage buckets hold files (images, PDFs). Policies for `storage.objects` control who can upload/read/delete each file path.

### Migrations
Migrations are versioned SQL files in `supabase/migrations/`. They are the source of truth for schema and policies and make changes reproducible.

### TypeScript Database Types
`src/integrations/supabase/types.ts` is generated from schema. It gives typed query safety so frontend code matches actual columns/types.

### Data Fetching
We use TanStack Query + typed Supabase helpers. Query hooks load data; mutation hooks write data; loading/error states stay minimal and targeted.

### Role-Based Access
Roles (hospital, AFH owner, patient, pharmacy, admin) are app-level authorization rules layered on top of auth identity and enforced via RLS plus route guards.

### Why Mock Data Is Replaced Carefully
Large rewrites can break working UX. We will replace one feature at a time, keep routes/components stable, and add only essential loading/error UI.

---

## Checkpoint Learning Log

### CP00 - Repository Baseline and Execution Docs
- **Status:** DONE
- **What was implemented:** Repo inspection completed; checkpoint workflow docs created (`checklist.md`, `LearningGuide.md`, `AIRules.md`).
- **Why it was implemented that way:** A strict execution framework prevents drift and keeps backend work incremental.
- **What Supabase features were used:** Schema/migration review only (no new DB changes yet).
- **What to learn from it:** Good backend execution starts with constraints, sequence, and measurable acceptance criteria.
- **How to verify it yourself:** Open all 3 root docs and confirm checkpoint alignment and current checkpoint marker.

### CP01 - Foundation Audit, Conventions, and Migration Baseline
- **Status:** DONE
- **What was implemented:** Added a CP01 foundation migration (`20260315160500_cp01_foundation_conventions.sql`), introduced shared status enums, added `updated_at` to `afh_photos`, standardized `updated_at` trigger attachment via `attach_updated_at_trigger`, and added typed backend helper scaffolding under `src/lib/backend/*`.
- **Why it was implemented that way:** Establishing conventions first keeps future checkpoints consistent and prevents duplicated auth/query/role logic while reducing migration drift.
- **What Supabase features were used:** SQL migrations, Postgres functions/triggers, enum types, table constraints, and typed client schema updates (`src/integrations/supabase/types.ts`).
- **What to learn from it:** A strong backend foundation is mostly standards: consistent timestamps, predictable status types, explicit constraints, and centralized access helpers.
- **How to verify it yourself:** Confirm the migration file exists and review its trigger/constraint/enum sections, then run `npm run build` to verify the app still compiles with no UI flow changes.

### CP02 - Real Auth Wiring (Signup/Login/Session/Logout)
- **Status:** DONE
- **What was implemented:** Added a real auth provider with session bootstrap and `onAuthStateChange` listener, wired login/signup pages to `supabase.auth.signInWithPassword`/`signUp`, added sign-out actions to protected dashboards, and wrapped `/hospital`, `/afh`, `/search`, and `/pharmacy` routes with an auth guard.
- **Why it was implemented that way:** Centralizing auth state prevents duplicated session logic and keeps route protection consistent while minimizing UI surface changes.
- **What Supabase features were used:** `supabase.auth.getSession`, `supabase.auth.onAuthStateChange`, `supabase.auth.signInWithPassword`, `supabase.auth.signUp`, and `supabase.auth.signOut`.
- **What to learn from it:** Authentication has two layers: session state management (provider/listener) and route/action protection (guards + sign-out flow).
- **How to verify it yourself:** Sign up a user, sign in, access protected routes, sign out from dashboard headers, and confirm direct navigation to protected routes redirects back to `/login` when unauthenticated.

### CP03 - App Profile + Role System
- **Status:** DONE
- **What was implemented:** Added `profiles` table migration with `app_role` role field, RLS policies, admin-check helper function, and auth-user trigger/backfill (`handle_new_user_profile`) to auto-create profile rows. Updated auth context to load profile/role and enforced role-to-route guards for dashboard paths.
- **Why it was implemented that way:** Role must be authoritative in database, not inferred from UI selection. Auto-creation trigger + route guards keep identity and authorization aligned.
- **What Supabase features were used:** Table creation, enum-typed columns, RLS + policies, `SECURITY DEFINER` helper function, trigger on `auth.users`, and profile queries via Supabase client.
- **What to learn from it:** Auth answers “who are you”; profile role answers “what can you access.” Both are required for secure multi-sided products.
- **How to verify it yourself:** Apply CP03 migration, sign up each role type, confirm a `profiles` row exists per user, then verify each role can access only its allowed dashboard route.

### CP04 - Core Marketplace Profile Tables
- **Status:** DONE
- **What was implemented:** Added `hospital_profiles`, `pharmacy_profiles`, and `patient_profiles` tables with timestamps and role-scoped RLS. Added FK integration from role tables (including `afh_profiles`) to `profiles(user_id)`. Updated signup-trigger function to auto-create the correct role-scoped profile row and added backfill inserts for existing users.
- **Why it was implemented that way:** Keeping one role table per actor avoids overloaded schemas and makes access policies simpler and safer.
- **What Supabase features were used:** New tables, foreign keys, RLS/policies, `SECURITY DEFINER` role-check function, trigger-function replacement, and migration backfill SQL.
- **What to learn from it:** Core profile tables are domain identity records; linking them to `profiles` makes authorization and data ownership explicit.
- **How to verify it yourself:** Apply CP04 migration, inspect tables in Supabase, sign up one user per role, and confirm each account receives the expected role-scoped profile row with owner/admin policy behavior.

### CP05 - Typed Server/Data Access Layer
- **Status:** DONE
- **What was implemented:** Added typed feature modules for `profiles` and `afh` domains (`api.ts` + `queries.ts`), expanded query-key conventions, and refactored `AFHProfileEditor` to use typed helpers instead of inline Supabase calls.
- **Why it was implemented that way:** Centralized data access reduces duplication and makes future backend hookups safer and more incremental.
- **What Supabase features were used:** Typed table operations (`select/insert/update/delete`), storage upload/remove APIs, and TanStack Query wrappers for typed query/mutation patterns.
- **What to learn from it:** Data-layer consistency is a scaling tool; once helpers exist, replacing mock UI data becomes much safer and faster.
- **How to verify it yourself:** Review new files under `src/features/profiles` and `src/features/afh`, then confirm `AFHProfileEditor` no longer makes direct inline Supabase calls for core CRUD/photo operations.

### CP06 - Referrals Schema + Hospital Send Flow
- **Status:** DONE
- **What was implemented:** Added a new CP06 migration for `public.referrals` with sender/receiver/patient links, referral status lifecycle fields, audit timestamps, FK indexes, and RLS policies. Added `set_referral_status_audit_columns()` trigger logic for status-change timestamps. Added typed referral API/query modules (`src/features/referrals`) for hospital profile lookup, sent-referrals list, and send-referral mutation. Wired `HospitalDashboard` to live referral queries/mutations and replaced recent-referrals mock usage with real backend data.
- **Why it was implemented that way:** Referrals are the core transaction from hospital to AFH.
- **What Supabase features were used:** New `referrals` table migration, FK constraints, RLS/policies, trigger-function audit columns, `attach_updated_at_trigger`, typed Supabase table queries/mutations, and TanStack Query wrappers.
- **What to learn from it:** Relationship modeling plus policy boundaries are key for multi-tenant workflows.
- **How to verify it yourself:** Apply CP06 migration, sign in as a hospital user, send a referral from Hospital Dashboard, refresh and confirm it appears under Recent Referrals, then sign in as a different hospital and confirm that referral is not visible.

### CP07 - AFH Lead Inbox + Referral Accept/Decline Workflow
- **Status:** DONE
- **What was implemented:** Added CP07 migration (`20260315201000_cp07_referral_transition_guards.sql`) to enforce AFH/admin update policy for referrals and to add status transition guard logic (`referral_status_transition_allowed`) in trigger-based update enforcement. Added typed referral helpers for AFH incoming referral list and status updates. Rewired AFH Lead Inbox in `AFHDashboard` from mock data to real backend queries/mutations with minimal loading/empty-state handling.
- **Why it was implemented that way:** Bidirectional referral workflow requires controlled state transitions.
- **What Supabase features were used:** RLS update policy changes on `referrals`, trigger-function replacement for transition guards/audit-column integrity, typed Supabase update/list queries, and TanStack Query mutation/query invalidation for cross-dashboard consistency.
- **What to learn from it:** Workflow security is not just table access; it also includes valid state changes.
- **How to verify it yourself:** Apply CP07 migration, sign in as AFH owner, open Lead Inbox and accept/decline a pending referral, then sign in as sending hospital and confirm the referral status changed in Recent Referrals after reload.

### CP08 - AVS Forms (Text-first Model)
- **Status:** DONE
- **What was implemented:** Added CP08 migration (`20260315210000_cp08_avs_forms.sql`) with `avs_forms` schema, referral/hospital/AFH/patient linkage FKs, review lifecycle timestamps, status transition helper (`avs_form_status_transition_allowed`), audit trigger (`set_avs_form_status_audit_columns`), and role-scoped RLS policies. Added typed AVS feature helpers/hooks under `src/features/avs` for hospital create/list and AFH incoming list/status updates. Replaced hospital AVS mock block in `HospitalTabs.tsx` with real create/list workflow and replaced AFH patients AVS mock block in `AFHDashboard.tsx` with real incoming AVS data plus mark-viewed/mark-reviewed actions.
- **Why it was implemented that way:** Text AVS is fastest path to operational value before PDF complexity.
- **What Supabase features were used:** New table migration + FK constraints, RLS/policies, trigger-based status transition/audit enforcement, enum-typed status column (`avs_form_status`), typed Supabase list/insert/update operations, and TanStack Query wrappers.
- **What to learn from it:** Build core data model first, then layer file attachments later.
- **How to verify it yourself:** Apply CP08 migration, sign in as hospital and create an AVS from the AVS tab, sign in as the receiving AFH and confirm it appears in Patients, mark it viewed/reviewed, then return to hospital AVS list and confirm status is updated.

### CP09 - Prescriptions Workflow
- **Status:** DONE
- **What was implemented:** Added CP09 migration (`20260315223000_cp09_prescriptions.sql`) with `prescriptions` schema, referral/hospital/pharmacy/AFH/patient linkage FKs, JSON medication payload, status lifecycle timestamps, transition helper (`prescription_status_transition_allowed`), audit trigger (`set_prescription_status_audit_columns`), and role-scoped RLS policies for hospital/pharmacy/AFH/admin access. Added typed prescriptions feature helpers/hooks under `src/features/prescriptions` for hospital send/list, pharmacy profile lookup, pharmacy inbox list, and status updates. Replaced mock pharmacy UI blocks in `HospitalTabs.tsx` and `PharmacyDashboard.tsx` with backend-powered workflows.
- **Why it was implemented that way:** Prescription handoff involves multiple actors, so immutable payload + guarded status transitions keep the workflow predictable and auditable.
- **What Supabase features were used:** New table migration + FK constraints, JSONB payload + checks, RLS/policies, trigger-based status transition/audit enforcement, enum-typed status column (`prescription_status`), and typed Supabase list/insert/update operations with TanStack Query invalidation.
- **What to learn from it:** Multi-party healthcare workflows should separate immutable clinical payload from controlled operational state transitions.
- **How to verify it yourself:** Apply CP09 migration, sign in as hospital and send a prescription from the Pharmacy tab, sign in as the selected pharmacy and move it from `pending` to `processing` to `filled`, then return to hospital Pharmacy tab and confirm tracking reflects each status.

### CP10 - Favorites + Patient Persistence
- **Status:** DONE
- **What was implemented:** Added CP10 migration (`20260315230000_cp10_favorites.sql`) with `favorites` schema, patient/AFH linkage FKs, unique pair constraint (`patient_profile_id`, `afh_profile_id`), and patient-scoped RLS policies for select/insert/delete. Added typed favorites feature helpers/hooks under `src/features/favorites` for patient profile lookup plus favorite list/add/remove actions. Replaced patient dashboard local favorites state in `PatientSearch.tsx` with backend query/mutation wiring and switched home cards to live AFH profile IDs so favorites persist correctly.
- **Why it was implemented that way:** Favorites must be account-owned records, so ownership is anchored to `patient_profiles` and constrained by RLS + uniqueness.
- **What Supabase features were used:** New table migration + FK constraints, unique composite constraint, RLS/policies, updated-at trigger convention, and typed Supabase select/insert(delete via id pair) operations with TanStack Query invalidation.
- **What to learn from it:** Persisted user preferences are security-sensitive data too; they still need strict ownership and idempotent write patterns.
- **How to verify it yourself:** Apply CP10 migration, sign in as patient and save/un-save one or more homes, refresh page and confirm saved state persists, then sign in as a different patient and confirm those favorites are not visible or mutable.

### CP11 - Storage Policy Review + Optional AVS File Planning
- **Status:** DONE
- **What was implemented:** Added CP11 migration (`20260315233000_cp11_storage_policy_hardening.sql`) to harden `storage.objects` policies for the `afh-photos` bucket and align metadata-table writes with owner-scoped path conventions. Added helper function `afh_photo_object_belongs_to_current_user(...)`, replaced legacy upload/update/delete policies with explicit AFH-owner-or-admin checks, and tightened `public.afh_photos` insert/update/delete policies so non-admin users can only mutate rows for their own AFH profile and their own `<auth.uid()>/...` storage path. Added explicit planning notes for a future private AVS PDF bucket design without enabling that rollout yet.
- **Why it was implemented that way:** Bucket-level checks alone are not enough; storage-object and metadata-row ownership need to enforce the same boundary to avoid cross-profile file linkage.
- **What Supabase features were used:** `storage.objects` RLS policies, helper SQL function for path-scope checks, row-policy hardening on `public.afh_photos`, and migration-level policy comments/design notes.
- **What to learn from it:** Storage security needs both object-path authorization and relational ownership checks to stay least-privilege.
- **How to verify it yourself:** Apply CP11 migration, upload/delete an AFH photo as the owning AFH user (success), then attempt upload/delete with a non-owner path or different user identity (deny). Confirm public read still works for `afh-photos` objects while write/delete remain owner-scoped.

### CP12 - Security and RLS Hardening Across All Tables
- **Status:** DONE
- **What was implemented:** Added CP12 migration (`20260316000000_cp12_rls_hardening.sql`) to tighten role boundaries across core tables and remove remaining overbroad read paths. Hardened `profiles` by disallowing non-admin role changes/ownership reassignment (trigger guard) and preventing self-service admin role inserts via policy; also updated `handle_new_user_profile` to block admin self-assignment on signup metadata. Replaced `afh_profiles` and `afh_photos` public-read policies with authenticated role-scoped read policies (patient/hospital browse, AFH owner self-read, pharmacy linked-read for prescription contexts). Added least-privilege hospital directory read policies for AFH/pharmacy actors only when rows are linked via referrals/AVS/prescriptions.
- **Why it was implemented that way:** The highest-risk gaps were privilege escalation (`profiles.role`) and broad unauthenticated reads; these were closed while preserving workflow-critical cross-role visibility via explicit linked-record conditions.
- **What Supabase features were used:** RLS policy replacement, trigger-based mutation guardrails, `SECURITY DEFINER` signup-profile function hardening, and role helper functions (`is_current_user_admin`, `current_user_has_role`) in policy predicates.
- **What to learn from it:** Strong RLS is both about who can see data and who can mutate authorization metadata that controls future access.
- **How to verify it yourself:** Apply CP12 migration, attempt non-admin profile role change (deny), attempt signup metadata role=`admin` (should resolve to non-admin), verify patient/hospital can still browse AFH data, verify AFH/pharmacy can only resolve hospital names when linked to their referral/AVS/prescription rows, and confirm admin retains broad access.

### CP13 - Incremental Mock Data Replacement
- **Status:** DONE
- **What was implemented:** Completed the remaining mock-to-backend migration on dashboard flows while preserving layout and routing. `AFHDashboard.tsx` now uses live `afh_profiles` bed metrics (`beds_total`, `beds_available`, `beds_ready_today`) instead of local mock state, and bed actions persist through the typed AFH upsert mutation. The AFH settings tab now passes authenticated `userId`/`profileId` plus live profile data into `AFHProfileEditor` (replacing hardcoded starter content). Removed dead mock payload exports (`mockHomes`, `mockReferrals`, `mockLeads`) from `src/data/mockData.ts` while retaining shared `AFHHome` type + `SERVICES` constants used by UI mapping/filter controls.
- **Why it was implemented that way:** The incremental approach minimized churn by preserving component boundaries and visuals, and only replacing data sources/side effects where mocks still existed.
- **What Supabase features were used:** Existing role-scoped profile/referral/AVS/prescription/favorites queries with TanStack Query caching and typed profile upserts to persist AFH bed status updates.
- **What to learn from it:** Removing mocks safely is mostly about replacing state ownership and write paths first; UI structure can remain stable while backend data becomes authoritative.
- **How to verify it yourself:** As AFH, change bed availability/readiness and refresh to confirm persistence; verify lead inbox + AVS list still load from backend; verify hospital/pharmacy/patient dashboards continue to render live referral/prescription/favorites-backed data with no route or visual regressions.

### CP14 - Admin Readiness, Auditability, and Seed Data
- **Status:** DONE
- **What was implemented:** Added CP14 migration (`20260316003000_cp14_admin_audit_seed.sql`) with admin-focused operational RPC helpers and stronger timestamp audit guardrails. Added chronology constraints (`status_changed_at`, terminal timestamps) across `referrals`, `avs_forms`, and `prescriptions` to enforce sane workflow timelines. Added `admin_workflow_counts()` and `admin_recent_workflow_events(max_rows)` as admin-only read helpers for cross-table monitoring. Added optional deterministic dev seed function `seed_cp14_demo_data(reset_existing)` plus seed docs/scripts under `supabase/seeds/` for reproducible QA setup. Added a typed admin feature module (`src/features/admin`) with hooks/APIs aligned to new admin RPCs.
- **Why it was implemented that way:** Admin readiness was delivered backend-first to avoid premature UI scope while still making operations queryable and testable from typed app code and SQL.
- **What Supabase features were used:** Security-definer SQL functions for admin-only monitoring/seed operations, additive check constraints for audit chronology, typed Supabase RPC accessors, and optional seed SQL assets.
- **What to learn from it:** Auditability is stronger when lifecycle timestamps are both auto-maintained and constrained at schema level; admin observability can be introduced via narrow read APIs before building full admin screens.
- **How to verify it yourself:** Apply CP14 migration, run `select * from public.admin_workflow_counts();` as admin, run `select * from public.admin_recent_workflow_events(25);` as admin, verify non-admin invocation is denied, then run `select public.seed_cp14_demo_data(false);` in dev and confirm referrals/AVS/prescriptions/favorites appear with `CP14_SEED:*` markers.

### CP15 - Deployment Readiness and Final Backend Verification
- **Status:** DONE
- **What was implemented:** Finalized CP15 with an executable preflight (`npm run verify:cp15`), a live multi-role matrix runner (`npm run verify:cp15:live`), and completed deployment runbook updates in `docs/cp15_deployment_readiness.md`. Added CP15 hotfix migrations `20260316013000_cp15_prescription_referral_lookup_fix.sql`, `20260316014500_cp15_hospital_policy_recursion_fix.sql`, and `20260316021000_cp15_afh_policy_recursion_fix.sql` to resolve production-facing policy/trigger edge cases uncovered during live testing. Updated `.env.example`/`README.md` to include live verification requirements (`SUPABASE_SERVICE_ROLE_KEY`).
- **Why it was implemented that way:** Live role verification exposed policy recursion paths that static review would miss; keeping fixes additive in migrations preserved auditability while restoring least-privilege access behavior.
- **What Supabase features were used:** Forward-only migrations, RLS policy rewrites, `SECURITY DEFINER` helper functions to break policy recursion cycles, admin auth APIs for temporary role-user provisioning in live tests, and typed RPC/function alignment updates in `src/integrations/supabase/types.ts`.
- **What to learn from it:** Complex RLS ecosystems can form indirect recursive dependency graphs across tables; introducing narrowly scoped `SECURITY DEFINER` predicates is often the safest way to preserve policy intent without over-permissive fallback rules.
- **How to verify it yourself:** Run `npm run verify:cp15`, push migrations with `npx supabase db push`, then run `npm run verify:cp15:live` with `SUPABASE_SERVICE_ROLE_KEY` set. Confirm `docs/cp15_live_matrix_latest.md` reports `Overall: PASS` and that non-admin users are denied `admin_*` RPC access.

---

## Key Concepts Glossary
- **Auth user:** A record in `auth.users` created by Supabase Auth for login identity.
- **Profile row:** Application-specific user metadata row linked to `auth.users.id`.
- **RLS:** Row Level Security, database-level row access control per user context.
- **Policy:** SQL rule that allows/blocks operations under RLS.
- **Migration:** Versioned SQL change file that evolves schema and policies.
- **Bucket:** Supabase Storage container for files.
- **Generated DB types:** TypeScript definitions generated from current database schema.
- **Mutation:** Write operation (insert/update/delete).
- **Query:** Read operation (select/list/detail).
- **Role guard:** App logic that restricts route/action based on user role.

---

## How This App Works End-to-End
1. User signs up/logs in with Supabase Auth.
2. App maps identity to an app `profiles` role row.
3. Role determines which dashboard route/actions are allowed.
4. Role-specific profile table data powers each dashboard.
5. Hospital creates referrals and AVS/prescriptions as needed.
6. AFH receives referrals/AVS and acts on assigned records only.
7. Pharmacy receives assigned prescriptions and updates statuses.
8. Patient can search AFHs and persist favorites to backend.
9. Admin role can review cross-system data through secure read policies.
10. RLS and policies enforce all access boundaries at the database level.
