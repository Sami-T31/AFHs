# DischargeLink Backend Checklist

## Current Checkpoint
- **CP15 - Deployment Readiness and Final Backend Verification**
- **Status:** DONE
- **Start condition:** Read `checklist.md`, `LearningGuide.md`, `AIRules.md`, and `namingconventions.md` before coding, and follow `namingconventions.md` for all new names.

## Project Progress
- **Overall completion:** 100%
- **Completed checkpoints:** 16 of 16 (`CP00`, `CP01`, `CP02`, `CP03`, `CP04`, `CP05`, `CP06`, `CP07`, `CP08`, `CP09`, `CP10`, `CP11`, `CP12`, `CP13`, `CP14`, `CP15`)
- **Remaining checkpoints:** `None`
- **Checkbox legend:** `[x]` = complete, `[ ]` = not complete

## Known Risks / Open Questions
- `afh-photos` storage bucket intentionally remains public-read in CP11/CP12; verify this remains acceptable for production privacy posture.
- AFH profile editing is now auth/profile wired, but photo list hydration still relies on local component state until dedicated photo-query wiring is added.
- Login UI still asks for user type; authorization now uses `profiles.role`, but default post-login navigation UX can be simplified later.
- PHI-sensitive domains (`referrals`, `avs_forms`, `prescriptions`) need strict RLS and least-privilege visibility from day one.
- Current migration history has a single baseline file; new migrations must be additive and carefully ordered.
- Admin UI is still not present; CP14 delivered backend helpers only (`src/features/admin`, admin RPCs).
- Confirm if patient-facing search should show all AFHs or only verified/public-approved listings.
- Local dependency install reports npm vulnerabilities; handle separately from CP work to avoid scope creep.
- Role-aware access now depends on `profiles` table presence; environments missing CP03 migration will block protected routes.
- `src/data/mockData.ts` now retains shared UI types/constants only; plan a follow-up extraction into a neutral `types/constants` module.
- CP06 uses placeholder patient metadata (`Pending Intake` / `TBD`) in hospital send flow until patient-linking UX is introduced in later checkpoints.
- CP14 seed helper requires at least one role profile per table before execution (`hospital_profiles`, `afh_profiles`, `pharmacy_profiles`, `patient_profiles`).
- CP15 live matrix now passes in remote verification (`docs/cp15_live_matrix_latest.md`); keep service-role key handling operationally secure in CI/dev workflows.

---

## [x] CP00 - Repository Baseline and Execution Docs
- **Status:** DONE
- **Objective:** Inspect the existing repo and create execution documents before implementation.
- **Why it matters:** Prevents random changes and establishes a checkpoint workflow.
- **Sub-checklist:**
  - [x] Audit routes, frontend data flow, Supabase integration, and migration state.
  - [x] Identify current mock-data dependency points.
  - [x] Create `checklist.md`, `LearningGuide.md`, and `AIRules.md`.
- **Expected files/tables/functions to create or update:**
  - Root docs: `checklist.md`, `LearningGuide.md`, `AIRules.md`.
- **Acceptance criteria:**
  - All three root docs exist and are tailored to actual repo structure.
  - Current checkpoint is clearly defined.
- **Test steps:**
  - Open each root markdown file and verify sections are complete.

## [x] CP01 - Foundation Audit, Conventions, and Migration Baseline
- **Status:** DONE
- **Objective:** Establish backend architecture conventions, migration discipline, and shared DB mechanics.
- **Why it matters:** Every later checkpoint depends on consistent schema naming, trigger behavior, and typed access patterns.
- **Sub-checklist:**
  - [x] Define backend folder conventions for client-side data access (query modules, auth helpers, role guards).
  - [x] Add migration(s) to standardize timestamp trigger attachment on all mutable tables created going forward.
  - [x] Verify and preserve existing `public.update_updated_at_column()` behavior.
  - [x] Add shared SQL constraints conventions (timestamps, status enums/text checks, foreign keys, cascade strategy).
  - [x] Regenerate/refresh Supabase TypeScript types after migration changes.
- **Expected files/tables/functions to create or update:**
  - `supabase/migrations/<timestamp>_foundation_conventions.sql`
  - `src/lib` or `src/features` backend access scaffolding files
  - `src/integrations/supabase/types.ts` (regenerated)
- **Acceptance criteria:**
  - Clear backend conventions are committed in code structure.
  - Trigger strategy is codified and applied where needed.
  - App still builds and runs.
- **Test steps:**
  - Run app and verify existing pages render unchanged.
  - Validate migration SQL compiles cleanly.
  - Confirm regenerated types include any new schema artifacts.

## [x] CP02 - Real Auth Wiring (Signup/Login/Session/Logout)
- **Status:** DONE
- **Objective:** Replace fake auth navigation with real Supabase auth flows.
- **Why it matters:** All role-based data access and RLS enforcement depend on real authenticated identities.
- **Sub-checklist:**
  - [x] Implement signup with `supabase.auth.signUp` and login with `supabase.auth.signInWithPassword`.
  - [x] Implement logout with `supabase.auth.signOut`.
  - [x] Add app-level auth/session provider and listener (`onAuthStateChange`).
  - [x] Preserve existing routes and UI layout; only minimal UX updates for real auth errors/loading.
  - [x] Add route guards for `/hospital`, `/afh`, `/search`, `/pharmacy` that require auth.
- **Expected files/tables/functions to create or update:**
  - `src/pages/Login.tsx`
  - `src/pages/Signup.tsx`
  - `src/App.tsx`
  - New auth helper/provider files under `src/`
- **Acceptance criteria:**
  - Users can sign up, sign in, persist session, and sign out.
  - Protected routes redirect unauthenticated users to `/login`.
  - No broad UI redesign.
- **Test steps:**
  - Create test account per role type path.
  - Reload browser and verify session persists.
  - Sign out and verify protected route access is blocked.

## [x] CP03 - App Profile + Role System
- **Status:** DONE
- **Objective:** Create an application-level profile table tied to `auth.users` and enforce role assignment.
- **Why it matters:** `auth.users` handles identity only; business roles belong in app tables.
- **Sub-checklist:**
  - [x] Create `profiles` table (`user_id`, role, display_name, created_at, updated_at).
  - [x] Add role constraints for `hospital`, `afh_owner`, `patient`, `pharmacy`, `admin`.
  - [x] Add trigger/function to create a `profiles` row on new auth signup.
  - [x] Add policy rules: users read/update only own profile; admin read-all.
  - [x] Wire signup flow to set selected role and profile metadata safely.
- **Expected files/tables/functions to create or update:**
  - `supabase/migrations/<timestamp>_profiles_and_roles.sql`
  - Auth/profile TypeScript helpers
  - `src/integrations/supabase/types.ts` (regenerated)
- **Acceptance criteria:**
  - Every authenticated user has exactly one app profile role record.
  - Role value controls dashboard access decisions.
- **Test steps:**
  - Sign up users for each role and confirm `profiles` entries.
  - Attempt cross-user profile updates and confirm RLS blocks them.

## [x] CP04 - Core Marketplace Profile Tables
- **Status:** DONE
- **Objective:** Implement `hospital_profiles`, `pharmacy_profiles`, and patient-profile persistence strategy; align AFH integration.
- **Why it matters:** Core actors need first-class profile entities for referrals, AVS, and prescriptions.
- **Sub-checklist:**
  - [x] Create `hospital_profiles` with organization metadata and contact fields.
  - [x] Create `pharmacy_profiles` with pharmacy metadata and operational status fields.
  - [x] Create `patient_profiles` or a scoped patient identity table for non-sensitive listing/favorites linkage.
  - [x] Confirm `afh_profiles` relationship strategy with `profiles` and `auth.users` remains consistent.
  - [x] Add per-table RLS for ownership and approved read scopes.
- **Expected files/tables/functions to create or update:**
  - `supabase/migrations/<timestamp>_core_profile_tables.sql`
  - `src/integrations/supabase/types.ts`
  - Minimal page wiring where profile creation is required post-signup
- **Acceptance criteria:**
  - Each role can create and update its own profile table record.
  - Cross-role unauthorized writes fail.
- **Test steps:**
  - Create one user per role and write profile rows.
  - Validate select/update permissions by signing in as another role.

## [x] CP05 - Typed Server/Data Access Layer
- **Status:** DONE
- **Objective:** Centralize Supabase access in typed helper modules instead of scattered inline queries.
- **Why it matters:** Reduces bugs, makes RLS failures easier to diagnose, and enables incremental mock replacement.
- **Sub-checklist:**
  - [x] Create typed query/mutation modules for auth user, profiles, AFH data, and shared utilities.
  - [x] Add normalized error handling helpers.
  - [x] Add TanStack Query key conventions and hooks wrappers.
  - [x] Refactor existing AFH editor queries into typed helpers.
- **Expected files/tables/functions to create or update:**
  - New files under `src/lib` or `src/features/*/api`
  - `src/components/AFHProfileEditor.tsx` (minimal internal wiring change only)
- **Acceptance criteria:**
  - No duplicated raw query logic for the same entity.
  - Existing AFH editor behavior remains intact.
- **Test steps:**
  - Run profile save/photo flows and verify no regression.
  - Confirm type checks pass on all helper signatures.

## [x] CP06 - Referrals Schema + Hospital Send Flow
- **Status:** DONE
- **Objective:** Implement the `referrals` backend model and hospital-side create/list behavior.
- **Why it matters:** Referrals are the core marketplace transaction.
- **Sub-checklist:**
  - [x] Create `referrals` table with sender hospital, receiving AFH, patient reference, status lifecycle, timestamps.
  - [x] Add audit columns (`created_at`, `updated_at`, status change timestamps).
  - [x] Implement hospital create referral mutation and hospital list sent referrals query.
  - [x] Replace only the relevant hospital mock referral views with real queries.
- **Expected files/tables/functions to create or update:**
  - `supabase/migrations/<timestamp>_referrals.sql`
  - Hospital referral query hooks and typed API helpers
  - `src/pages/HospitalDashboard.tsx` minimal data wiring changes
- **Acceptance criteria:**
  - Hospital user can create referral tied to its profile.
  - Hospital sees only its own sent referrals unless admin.
- **Test steps:**
  - Send referral from hospital account.
  - Verify referral appears in hospital list after reload.
  - Verify unrelated hospital cannot see it.

## [x] CP07 - AFH Lead Inbox + Referral Accept/Decline Workflow
- **Status:** DONE
- **Objective:** Implement AFH incoming leads and status transitions.
- **Why it matters:** Marketplace coordination requires secure bidirectional workflow.
- **Sub-checklist:**
  - [x] Build AFH query for incoming referrals based on AFH ownership.
  - [x] Implement status updates (`accepted`, `declined`, optional `tour_scheduled`) with transition guards.
  - [x] Add policy checks so AFH can only act on referrals addressed to its profile.
  - [x] Replace AFH lead mock list with real data.
- **Expected files/tables/functions to create or update:**
  - Additional migration for status constraints/triggers if needed
  - `src/pages/AFHDashboard.tsx` lead-tab wiring only
  - Referral API helper modules
- **Acceptance criteria:**
  - AFH sees incoming referrals only for its home/profile.
  - Accept/decline updates persist and reflect in hospital view.
- **Test steps:**
  - Create referral as hospital, switch to AFH account, accept/decline.
  - Return to hospital account and confirm updated status.

## [x] CP08 - AVS Forms (Text-first Model)
- **Status:** DONE
- **Objective:** Implement `avs_forms` with text-based discharge summary workflow.
- **Why it matters:** AVS delivery is a core operational requirement and must work before file upload support.
- **Sub-checklist:**
  - [x] Create `avs_forms` table linked to referral/patient/hospital/AFH where applicable.
  - [x] Include fields for diagnosis, medications, care instructions, review status, reviewed timestamps.
  - [x] Implement hospital create/list AVS queries.
  - [x] Implement AFH receive/view/mark-reviewed actions.
  - [x] Replace mock AVS blocks in hospital/AFH dashboards with real data.
- **Expected files/tables/functions to create or update:**
  - `supabase/migrations/<timestamp>_avs_forms.sql`
  - AVS API helpers/hooks
  - Minimal updates to AVS UI sections in existing components
- **Acceptance criteria:**
  - Hospital can create AVS tied to a patient/referral context.
  - AFH can see only AVS relevant to referrals it receives.
  - Review action is persisted.
- **Test steps:**
  - Create AVS as hospital, verify AFH visibility.
  - Mark reviewed as AFH and verify status reflects on reload.

## [x] CP09 - Prescriptions Workflow
- **Status:** DONE
- **Objective:** Implement `prescriptions` model and hospital/pharmacy workflow with status tracking.
- **Why it matters:** Pharmacy handoff is part of discharge readiness and existing UI already expects this flow.
- **Sub-checklist:**
  - [x] Create `prescriptions` table with medication payload, sender hospital, target pharmacy, optional AFH visibility.
  - [x] Add statuses (`pending`, `processing`, `filled`) with update guards.
  - [x] Implement hospital send/list and pharmacy list/status update actions.
  - [x] Add hospital tracking query and optional AFH read view per business rule.
  - [x] Replace pharmacy dashboard mock data with real query data.
- **Expected files/tables/functions to create or update:**
  - `supabase/migrations/<timestamp>_prescriptions.sql`
  - Pharmacy/hospital prescription API helpers
  - `src/pages/PharmacyDashboard.tsx` minimal data wiring change
- **Acceptance criteria:**
  - Pharmacy sees only prescriptions assigned to it.
  - Status transitions persist and reflect to hospital tracking.
- **Test steps:**
  - Create prescription as hospital.
  - Update to `processing` then `filled` as pharmacy.
  - Verify hospital tracking reflects each status.

## [x] CP10 - Favorites + Patient Persistence
- **Status:** DONE
- **Objective:** Persist patient favorites in backend and remove local-only favorite state dependence.
- **Why it matters:** Patient saved homes must survive refresh, sign-in changes, and multi-device use.
- **Sub-checklist:**
  - [x] Create `favorites` table linking patient user/profile to AFH profile.
  - [x] Add unique constraints to prevent duplicate favorites.
  - [x] Implement add/remove/list favorites helpers.
  - [x] Replace patient favorites local state persistence with backend-backed queries and mutations.
- **Expected files/tables/functions to create or update:**
  - `supabase/migrations/<timestamp>_favorites.sql`
  - Patient search query hooks/helpers
  - `src/pages/PatientSearch.tsx` minimal backend wiring
- **Acceptance criteria:**
  - Favorite actions require auth.
  - Favorites persist across reload/session.
- **Test steps:**
  - Save/un-save homes as patient and refresh page.
  - Verify another user cannot see or mutate these favorites.

## [x] CP11 - Storage Policy Review + Optional AVS File Planning
- **Status:** DONE
- **Objective:** Harden storage rules and document optional AVS PDF upload plan.
- **Why it matters:** Storage access is high-risk in healthcare contexts and future file support must be predesigned safely.
- **Sub-checklist:**
  - [x] Re-audit `afh-photos` bucket policies for least-privilege write/delete.
  - [x] Ensure AFH photo upload path conventions remain user-scoped.
  - [x] Add explicit design section for optional AVS PDF bucket (not full rollout yet unless required).
  - [x] Add migration/policy comments documenting intended access boundaries.
- **Expected files/tables/functions to create or update:**
  - `supabase/migrations/<timestamp>_storage_policy_hardening.sql` (if policy changes needed)
  - Documentation notes in `LearningGuide.md`
- **Acceptance criteria:**
  - Storage rules are explicit and auditable.
  - Optional AVS file strategy is clearly documented for future checkpoint extension.
- **Test steps:**
  - Upload/delete AFH photo as owner and verify success.
  - Attempt unauthorized delete/upload path and verify denial.

## [x] CP12 - Security and RLS Hardening Across All Tables
- **Status:** DONE
- **Objective:** Validate and harden RLS for every implemented table and role path.
- **Why it matters:** Incomplete or permissive RLS is the highest backend risk.
- **Sub-checklist:**
  - [x] Review policies table-by-table: `profiles`, `afh_profiles`, `afh_photos`, `hospital_profiles`, `pharmacy_profiles`, `patient_profiles`, `referrals`, `avs_forms`, `prescriptions`, `favorites`.
  - [x] Enforce ownership and role checks in each policy.
  - [x] Add admin-read policies where needed without widening regular user access.
  - [x] Validate public vs authenticated read boundaries.
- **Expected files/tables/functions to create or update:**
  - `supabase/migrations/<timestamp>_rls_hardening.sql`
  - Any role helper SQL functions used by policies
- **Acceptance criteria:**
  - Unauthorized cross-user access is blocked for all sensitive tables.
  - Intended role-based reads/writes continue to function.
- **Test steps:**
  - Perform positive and negative permission checks with at least 4 user roles.
  - Document policy test matrix results in `LearningGuide.md`.

## [x] CP13 - Incremental Mock Data Replacement
- **Status:** DONE
- **Objective:** Replace remaining mock sources with real Supabase queries in a controlled, non-disruptive manner.
- **Why it matters:** Abrupt rewrites risk UI breakage; controlled replacement keeps app stable.
- **Sub-checklist:**
  - [x] Replace `mockReferrals`, `mockLeads`, AVS mocks, pharmacy mocks, and favorites local state incrementally.
  - [x] Keep existing route/component structure and visual design.
  - [x] Add loading/error states only where needed for backend calls.
  - [x] Remove dead mock-only branches once backed by real data.
- **Expected files/tables/functions to create or update:**
  - `src/pages/HospitalDashboard.tsx`
  - `src/pages/AFHDashboard.tsx`
  - `src/pages/PharmacyDashboard.tsx`
  - `src/pages/PatientSearch.tsx`
  - `src/data/mockData.ts` (eventual deprecation scope notes)
- **Acceptance criteria:**
  - Primary dashboard flows read from Supabase for live data.
  - UI/UX remains visually consistent with current app.
- **Test steps:**
  - Walk all dashboards end-to-end and validate data updates without manual refresh where expected.
  - Confirm no route regressions.

## [x] CP14 - Admin Readiness, Auditability, and Seed Data
- **Status:** DONE
- **Objective:** Prepare backend for admin operations and developer seed workflows.
- **Why it matters:** Admin oversight and reproducible local dev data are required for operations and QA.
- **Sub-checklist:**
  - [x] Add admin-friendly read helpers/policies for cross-table monitoring.
  - [x] Ensure all key tables include proper timestamps and status history fields.
  - [x] Add optional seed strategy for local/dev environments.
  - [x] Document admin assumptions and non-UI operations.
- **Expected files/tables/functions to create or update:**
  - `supabase/migrations/<timestamp>_admin_audit_seed.sql` (or split migrations)
  - Optional seed SQL/scripts under `supabase/`
  - Updated data access helpers
- **Acceptance criteria:**
  - Admin role can review required marketplace entities without violating least privilege for non-admin users.
  - Seed approach can populate representative test data.
- **Test steps:**
  - Execute seed in dev and validate dashboards with realistic records.
  - Verify admin reads succeed while non-admin cross-tenant reads fail.

## [x] CP15 - Deployment Readiness and Final Backend Verification
- **Status:** DONE
- **Objective:** Validate end-to-end backend flows and production-readiness checklist.
- **Why it matters:** Final verification prevents incomplete launch with hidden auth/RLS regressions.
- **Sub-checklist:**
  - [x] Run full manual test matrix for all role flows.
  - [x] Validate required environment variables and startup behavior.
  - [x] Confirm migration ordering and rollback strategy notes.
  - [x] Capture remaining known gaps and post-MVP follow-ups.
  - [x] Ensure generated types and code are in sync with schema.
- **Expected files/tables/functions to create or update:**
  - Final updates to `checklist.md`, `LearningGuide.md`, `AIRules.md`
  - `docs/cp15_deployment_readiness.md`
  - `docs/cp15_live_matrix_latest.md`
  - `.env.example`
  - `scripts/verification/cp15_preflight.sh`
  - `scripts/verification/cp15_live_matrix.mjs`
  - Any final migration/policy fixes from verification
- **Acceptance criteria:**
  - End-to-end flows work: auth, profiles, referrals, AVS, prescriptions, favorites.
  - All checkpoints are marked DONE or explicitly BLOCKED with reasons.
- **Test steps:**
  - Run `npm run verify:cp15` for preflight checks.
  - Execute full smoke test script/manual walkthrough.
  - Verify each role’s dashboard reflects only authorized data.
  - Confirm app is runnable after clean install and env setup.
