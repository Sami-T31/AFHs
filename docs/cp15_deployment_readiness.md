# CP15 Deployment Readiness Runbook

## Scope
Final backend verification for auth, profiles, referrals, AVS forms, prescriptions, favorites, migration health, and release safety checks.

## Environment Variables
Required app variables:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Optional variables:
- `VITE_SUPABASE_PROJECT_ID` (project metadata)
- `SUPABASE_SERVICE_ROLE_KEY` (required for `npm run verify:cp15:live`)

Reference template:
- `.env.example`

## Startup and Build Behavior (Captured March 15, 2026 PST)
Commands executed:
1. `npm test` -> PASS (1/1 tests)
2. `npm run build` -> PASS
3. `npm run dev` -> PASS (Vite served on fallback port `8081` because `8080` was already in use)
4. `npm run lint` -> FAIL (known baseline lint debt, not introduced by CP15)
5. `npm run verify:cp15` -> PASS (lint remains non-blocking in this runbook)

## Migration Ordering
Current additive migration chain:
1. `20260315033013_2dee8dd4-dd3f-4aab-a4f8-947b9b80fddc.sql`
2. `20260315160500_cp01_foundation_conventions.sql`
3. `20260315163300_cp03_profiles_and_roles.sql`
4. `20260315164800_cp04_core_profile_tables.sql`
5. `20260315192000_cp06_referrals_schema.sql`
6. `20260315201000_cp07_referral_transition_guards.sql`
7. `20260315210000_cp08_avs_forms.sql`
8. `20260315223000_cp09_prescriptions.sql`
9. `20260315230000_cp10_favorites.sql`
10. `20260315233000_cp11_storage_policy_hardening.sql`
11. `20260316000000_cp12_rls_hardening.sql`
12. `20260316003000_cp14_admin_audit_seed.sql`
13. `20260316013000_cp15_prescription_referral_lookup_fix.sql`
14. `20260316014500_cp15_hospital_policy_recursion_fix.sql`
15. `20260316021000_cp15_afh_policy_recursion_fix.sql`

## Rollback Strategy Notes
This project follows forward-only additive migration practice.

If a release issue is found:
1. Stop rollout and identify offending migration/policy/function.
2. Add a compensating hotfix migration that safely reverts behavior (do not edit old migration files).
3. Re-run preflight checks (`npm run verify:cp15`) and targeted role/RLS validation.
4. If data integrity is impacted, restore from Supabase backup/PITR and re-apply only validated migrations.
5. Document incident + corrective migration in `LearningGuide.md`.

## Live Role Flow Matrix (Executed March 15, 2026 PST / March 16, 2026 UTC)
Source report: `docs/cp15_live_matrix_latest.md`

| Area | Hospital | AFH | Pharmacy | Patient | Admin | Status |
|---|---|---|---|---|---|---|
| Auth login/logout + route guard | PASS | PASS | PASS | PASS | PASS | PASS |
| Profile read/write own role table | PASS | PASS | PASS | PASS | PASS | PASS |
| Referral send + inbox + status transitions | PASS | PASS | N/A | N/A | PASS | PASS |
| AVS send + incoming + review transitions | PASS | PASS | N/A | N/A | PASS | PASS |
| Prescription send + pharmacy status updates | PASS | PASS | PASS | N/A | PASS | PASS |
| Favorites add/remove + persistence isolation | N/A | N/A | N/A | PASS | PASS | PASS |
| Admin monitoring RPC access (`admin_*`) | N/A | N/A | N/A | N/A | PASS | PASS |
| Non-admin denied from admin RPC access | PASS | PASS | PASS | PASS | N/A | PASS |

Overall live matrix result: `PASS`.

## CP14 Seed Usage for QA
Preconditions:
- At least one row exists in each role profile table:
  - `hospital_profiles`
  - `afh_profiles`
  - `pharmacy_profiles`
  - `patient_profiles`

Run seed:
```sql
select public.seed_cp14_demo_data(false);
```

Reset and reseed:
```sql
select public.seed_cp14_demo_data(true);
```

## Remaining Gaps / Follow-Ups
1. Resolve baseline lint debt so release checks are fully green.
2. Decide whether public-read AFH photo storage posture remains acceptable for production privacy requirements.
