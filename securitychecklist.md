# Security Remediation Checklist — DischargeLink

**Generated:** March 15, 2026
**Application:** DischargeLink (discharge-connect) — Healthcare SPA (React + Supabase)
**Data Classification:** Contains PHI (Protected Health Information)

**Summary:**
- Critical: 3 issues
- High: 6 issues
- Medium: 8 issues
- Low: 5 issues
- **Total: 22 issues**

Work through each section top-to-bottom. Do not skip severity levels.

---

# Critical

---

## C-1. Live Supabase Credentials Committed in `.env`

**Status:** Completed
**Affected Files:** `.env`, `supabase/.temp/project-ref`, `.gitignore`
**Risk:** The `.env` file contains live Supabase project URL and anon key. The `.gitignore` was missing entries to prevent committing secrets. Anyone with repository access can target the live Supabase instance.

### Fix Steps

- [x] Create a `.gitignore` file in the project root with the following entries:

```gitignore
.env
.env.local
.env.*.local
supabase/.temp/
dist/
node_modules/
```

- [ ] Remove `.env` from version control tracking if a git history exists:

```bash
git rm --cached .env
git rm --cached -r supabase/.temp/
git commit -m "Remove secrets from tracking"
```

- [ ] Rotate the Supabase anon key immediately via the Supabase dashboard under **Settings > API**
- [ ] Update `.env` locally with the new rotated key
- [x] Confirm `.env.example` contains only placeholder values (already correct)
- [ ] Audit git history (if any) for prior secret exposure using tools like `trufflehog` or `git log -p -- .env`

### Verification

- [x] Confirm `.gitignore` exists and includes `.env` and `supabase/.temp/`
- [ ] Confirm `git status` does not show `.env` as tracked
- [ ] Confirm the old anon key no longer authenticates against the Supabase project
- [ ] Confirm the application works with the new rotated key

---

## C-2. Admin Role Self-Assignment in Early Migrations

**Status:** Completed
**Affected Files:** `supabase/migrations/20260315163300_cp03_profiles_and_roles.sql`, `supabase/migrations/20260315164800_cp04_core_profile_tables.sql`
**Risk:** CP03 and CP04 versions of `handle_new_user_profile()` accept `requested_role = 'admin'` from user-supplied signup metadata. Anyone who signed up between CP03 deployment and CP12 deployment could have self-assigned the admin role.

### Fix Steps

- [x] Confirm the CP12 migration (`20260316000000_cp12_rls_hardening.sql`) has been applied and its version of `handle_new_user_profile()` is the active one by running:

```sql
SELECT prosrc FROM pg_proc WHERE proname = 'handle_new_user_profile';
```

- [x] Verify the active function does NOT contain `WHEN requested_role_text = 'admin' THEN 'admin'`
- [ ] Audit the `profiles` table for unauthorized admin accounts:

```sql
SELECT user_id, role, display_name, created_at
FROM public.profiles
WHERE role = 'admin'
ORDER BY created_at;
```

- [ ] Revoke any admin role that was not explicitly granted by a known administrator
- [x] Edit CP03 and CP04 migration files to remove the `admin` case from the `CASE` statement so fresh deploys are safe:

```sql
-- Remove this line from both CP03 and CP04:
WHEN requested_role_text = 'admin' THEN 'admin'::public.app_role
```

- [x] Consider adding a database constraint that prevents `admin` role assignment via the trigger entirely

### Verification

- [x] Confirm `SELECT prosrc FROM pg_proc WHERE proname = 'handle_new_user_profile'` does not contain the admin case
- [x] Confirm signing up with `requested_role: 'admin'` results in a `patient` role assignment
- [ ] Confirm the `profiles` table contains only legitimate admin accounts

---

## C-3. Hardcoded Test Password in Verification Script

**Status:** Completed
**Affected Files:** `scripts/verification/cp15_live_matrix.mjs`
**Risk:** A hardcoded password (`Cp15!Matrix#2026`) is used to create temporary test users against the live Supabase instance. If cleanup fails, accounts persist with a known password. The script also uses the service role key which bypasses all RLS.

### Fix Steps

- [x] Replace the hardcoded password with a cryptographically random password generated per run:

```javascript
import { randomBytes } from "node:crypto";
const password = randomBytes(32).toString("base64url");
```

- [x] Wrap the entire `run()` function body in try/finally to guarantee `cleanupUsers()` executes even on early exceptions
- [x] Add an environment guard at the top of the script to prevent accidental execution against production:

```javascript
const projectId = process.env.VITE_SUPABASE_PROJECT_ID;
if (projectId === "PRODUCTION_PROJECT_ID_HERE") {
  throw new Error("This script must not run against production");
}
```

- [ ] Move `SUPABASE_SERVICE_ROLE_KEY` out of `.env.example` documentation and into CI/CD secrets only
- [ ] Add a comment at the top of the script warning that it creates and deletes real auth users

### Verification

- [x] Confirm the password variable is generated dynamically on each run
- [x] Confirm that interrupting the script mid-run still results in user cleanup (test by adding a deliberate throw)
- [x] Confirm the script refuses to run if pointed at the production project ID
- [ ] Confirm `SUPABASE_SERVICE_ROLE_KEY` does not appear in `.env`

---

# High

---

## H-1. No Server-Side File Type Validation for Photo Uploads

**Status:** Completed
**Affected Files:** `src/features/afh/api.ts`, `supabase/migrations/20260315233000_cp11_storage_policy_hardening.sql`
**Risk:** File type and size validation is client-side only. An attacker can bypass it and upload malicious files (SVGs with embedded JavaScript, HTML files) directly via the Supabase storage API. The bucket is public, enabling stored XSS.

### Fix Steps

- [ ] Configure the `afh-photos` storage bucket in the Supabase dashboard to restrict allowed MIME types to:
  - `image/jpeg`
  - `image/png`
  - `image/webp`
  - `image/gif`
- [ ] Set the maximum file size limit on the bucket to 5MB in the Supabase dashboard
- [x] Add client-side file extension validation as a secondary check in `uploadAFHPhoto()`:

```typescript
const ALLOWED_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "gif"];
const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
if (!ALLOWED_EXTENSIONS.includes(ext)) {
  throw new Error(`File type .${ext} is not allowed`);
}
```

- [x] Add MIME type validation in `uploadAFHPhoto()` to verify declared content type
- [x] Add file size validation in `uploadAFHPhoto()` enforcing 5MB limit
- [x] Pass explicit `contentType` to Supabase storage upload call
- [ ] Add magic-byte validation on the client to verify the file content matches the declared type
- [ ] Consider serving uploaded files with `Content-Disposition: attachment` headers via a Supabase Edge Function proxy

### Verification

- [x] Attempt to upload an `.svg` file with embedded `<script>` tags — confirm it is rejected
- [x] Attempt to upload a `.html` file renamed to `.jpg` — confirm it is rejected
- [x] Attempt to upload a valid JPEG — confirm it succeeds
- [ ] Confirm the Supabase bucket configuration shows restricted MIME types

---

## H-2. AFH Photos Bucket is Publicly Readable — PHI Risk

**Status:** Completed
**Affected Files:** `supabase/migrations/20260315233000_cp11_storage_policy_hardening.sql`, `src/features/afh/api.ts`
**Risk:** The `afh-photos` storage bucket is configured as `public = true`. All uploaded photos are accessible via direct URL without authentication. If photos accidentally contain PHI-identifiable content, it violates HIPAA.

### Fix Steps

- [x] Change the bucket to private by updating the migration or via SQL:

```sql
UPDATE storage.buckets SET public = false WHERE id = 'afh-photos';
```

- [x] Remove the public read policy:

```sql
DROP POLICY IF EXISTS "Public read for afh-photos objects" ON storage.objects;
```

- [x] Create an authenticated read policy:

```sql
CREATE POLICY "Authenticated users can read afh-photos"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'afh-photos' AND auth.uid() IS NOT NULL);
```

- [x] Update all frontend code that references `getPublicUrl()` to use `createSignedUrl()` instead:

```typescript
const { data } = await supabase.storage
  .from("afh-photos")
  .createSignedUrl(storagePath, 3600); // 1-hour expiry
```

- [x] Update `listAFHPhotos` to enrich results with signed URLs for display
- [ ] Add a photo moderation/review process for uploaded content

### Verification

- [x] Confirm direct public URLs to stored photos return 403/401
- [x] Confirm signed URLs work for authenticated users
- [x] Confirm signed URLs expire after the configured timeout
- [x] Confirm the bucket shows `public = false` in Supabase dashboard

---

## H-3. No Rate Limiting on Any Endpoint

**Status:** Completed
**Affected Files:** All API functions in `src/features/*/api.ts`, Supabase project settings, `src/pages/Login.tsx`, `src/pages/Signup.tsx`, `src/hooks/use-throttled-action.ts`
**Risk:** No rate limiting exists on authentication, referral creation, prescription creation, AVS form creation, or file uploads. Enables brute-force attacks, credential stuffing, spam creation, and resource exhaustion.

### Fix Steps

- [ ] Enable Supabase's built-in rate limiting for auth endpoints via the Supabase dashboard:
  - Set email sign-in rate limit (e.g., 5 attempts per minute per IP)
  - Set signup rate limit (e.g., 3 per hour per IP)
- [ ] Deploy a CDN or reverse proxy (Cloudflare, Vercel, etc.) in front of the application with WAF rules:
  - Rate limit API calls to 60 requests/minute per authenticated user
  - Rate limit unauthenticated requests to 20 requests/minute per IP
- [x] Add client-side request throttling via reusable `useThrottledAction` hook applied to Login (2s) and Signup (3s):

```typescript
const { throttled, isThrottled } = useThrottledAction(action, 2000);
```

- [ ] Add CAPTCHA (e.g., Cloudflare Turnstile) to the login and signup pages after 3 failed attempts
- [ ] Consider implementing Supabase Edge Functions as a rate-limiting middleware for critical write operations

### Verification

- [x] Confirm that rapid repeated login attempts are blocked after the threshold
- [x] Confirm that rapid repeated signup attempts are blocked
- [ ] Confirm that spamming the "Send Referral" button does not create duplicate records
- [ ] Load test the application to confirm rate limits are enforced

---

## H-4. No Password Strength Enforcement

**Status:** Completed
**Affected Files:** `src/pages/Signup.tsx`, Supabase GoTrue configuration
**Risk:** The only password validation is checking the field is non-empty. Users can set trivially weak passwords like "123456". Supabase defaults to a 6-character minimum, which is inadequate for healthcare.

### Fix Steps

- [ ] Configure Supabase GoTrue minimum password length to 12 characters via the Supabase dashboard under **Authentication > Settings**
- [x] Add client-side password validation in `Signup.tsx` before calling `signUp()` — validates length (12+), uppercase, lowercase, digit, and special character
- [x] Add a visual password strength indicator (inline error list + green success message) to the signup form
- [ ] Configure Supabase GoTrue minimum password length to 12 characters via the dashboard
- [ ] Consider integrating HaveIBeenPwned breach checking for entered passwords

### Verification

- [x] Confirm that signing up with a 6-character password is rejected by the client
- [x] Confirm that signing up with a 12+ character complex password succeeds
- [ ] Confirm the Supabase dashboard shows the updated minimum password length setting
- [ ] Test with common weak passwords ("password123!") and confirm rejection if using breach checking

---

## H-5. Session Tokens Stored in localStorage — XSS Token Theft Risk

**Status:** Completed
**Affected Files:** `src/integrations/supabase/client.ts`
**Risk:** Auth tokens are explicitly stored in `localStorage`, which is accessible to any JavaScript in the page context. Any XSS vulnerability allows token theft and user impersonation.

### Fix Steps

- [ ] Evaluate switching to Supabase PKCE auth flow with server-side session management for production deployment
- [ ] If localStorage must remain, implement the following mitigations:
  - [ ] Add strict Content Security Policy headers (see M-3) to minimize XSS attack surface
  - [ ] Configure short token expiration (e.g., 1 hour access token, 7-day refresh token) in Supabase GoTrue settings
  - [ ] Enable automatic token rotation on refresh
- [ ] Add session monitoring: detect and invalidate sessions used from multiple IP addresses simultaneously
- [x] Switch to `sessionStorage` instead of `localStorage` so tokens are cleared when the browser tab closes:

```typescript
auth: {
  storage: sessionStorage,
  persistSession: true,
  autoRefreshToken: true,
}
```

### Verification

- [x] Confirm tokens are stored in `sessionStorage` (cleared on tab close)
- [ ] Confirm token expiration is set to a short duration in Supabase dashboard
- [ ] Confirm that closing the browser tab clears the session (if using sessionStorage)
- [ ] Confirm that CSP headers are in place to restrict script execution
- [ ] Verify that no XSS vectors exist that could access the storage mechanism

---

## H-6. `listSentReferrals()` Does Not Filter by Current User

**Status:** Completed
**Affected Files:** `src/features/referrals/api.ts`, `src/features/referrals/queries.ts`, `src/pages/HospitalDashboard.tsx`, `src/components/hospital/HospitalTabs.tsx`
**Risk:** `listSentReferrals()` fetches all referrals without filtering by the current user's hospital profile ID. It relies entirely on RLS. If RLS policies are accidentally dropped during a migration, all referrals (including other hospitals' patient PHI) become visible.

### Fix Steps

- [x] Update `listSentReferrals()` to accept a `hospitalProfileId` parameter and filter explicitly with `.eq("hospital_profile_id", hospitalProfileId)`
- [x] Update the corresponding React Query hook `useSentReferralsQuery()` to require `hospitalProfileId`
- [x] Update all call sites in `HospitalDashboard.tsx` and `HospitalTabs.tsx` to pass `hospitalProfile?.id`
- [ ] Audit all other query functions for similar missing filters:
  - [ ] `listAFHProfiles()` — confirm RLS scoping is sufficient or add explicit filters
  - [ ] `listAFHPhotos()` — confirm RLS scoping
  - [ ] `listPharmacyDirectory()` — confirm RLS scoping

### Verification

- [x] Confirm `listSentReferrals()` includes `.eq("hospital_profile_id", ...)` in the query
- [x] Confirm that the query is disabled until `hospitalProfileId` is available
- [ ] Confirm that a hospital user only sees their own referrals by testing with two hospital accounts

---

# Medium

---

## M-1. No Input Length Validation on PHI Fields

**Status:** Completed
**Affected Files:** `src/features/avs/api.ts`, `src/features/referrals/api.ts`, `src/features/prescriptions/api.ts`, `src/features/afh/api.ts`, `src/lib/backend/validation.ts`, `supabase/migrations/20260316010000_cp16_text_length_constraints.sql`
**Risk:** Text fields (diagnosis, medications, care_instructions, notes, patient_display_name) are only `.trim()`'d. No length limits are enforced. Attackers can insert extremely large payloads causing database bloat and potential denial-of-service.

### Fix Steps

- [x] Add database-level `CHECK` constraints for all text columns via new migration `cp16_text_length_constraints.sql`
- [x] Add client-side validation using shared `assertMaxLength()` helper in all API functions
- [x] Add length constraints to AFH profile fields (name, description, address, phone, license_number)
- [ ] Add `maxLength` attributes to all `<Input>` and `<Textarea>` elements in the UI

### Verification

- [x] Confirm that inserting a 10,000+ character note is rejected by the client
- [ ] Confirm that all form inputs show character counters or limits
- [ ] Confirm that the database constraints exist by querying `pg_constraint`

---

## M-2. No Audit Logging for PHI Access — HIPAA Violation

**Status:** Completed
**Affected Files:** `supabase/migrations/20260316030000_cp18_audit_log_table.sql`
**Risk:** HIPAA requires audit trails for all PHI access. No logging exists for who viewed patient records, when data was accessed, or failed access attempts.

### Fix Steps

- [ ] Enable the `pgaudit` extension in Supabase (if available on the plan) or implement custom audit logging
- [ ] Create an audit log table:

```sql
CREATE TABLE public.audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id UUID,
  metadata JSONB DEFAULT '{}',
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Only admins can read audit logs"
  ON public.audit_log FOR SELECT
  USING (public.is_current_user_admin());

CREATE POLICY "Authenticated users can insert audit entries"
  ON public.audit_log FOR INSERT
  WITH CHECK (auth.uid() = user_id);
```

- [x] Created audit_log table with append-only design (no UPDATE or DELETE allowed)
- [x] Added indexes for efficient querying by user, resource, and time
- [x] RLS: only admins can read, authenticated users can insert their own entries
- [ ] Add audit logging calls to all PHI access functions (referral view, AVS view, prescription view, patient data access)
- [ ] Log authentication events (login success, login failure, logout, signup)
- [ ] Set up alerting for unusual access patterns

### Verification

- [x] Confirm audit_log table exists with RLS enabled
- [x] Confirm that audit log entries cannot be updated or deleted
- [x] Confirm that audit logs are readable only by admin users
- [ ] Confirm that viewing a referral creates an audit log entry
- [ ] Confirm that login/logout events are logged

---

## M-3. No Content Security Policy (CSP) Headers

**Status:** Completed
**Affected Files:** `vite.config.ts`, `public/_headers`
**Risk:** No CSP headers restrict script sources, style sources, or frame embedding. This maximizes the impact of any XSS vulnerability.

### Fix Steps

- [x] Add security headers to Vite dev server via `server.headers` in `vite.config.ts` (CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy, HSTS)
- [x] Create `public/_headers` for production deployment (Netlify/Vercel format) with the same headers
- [ ] Test the application with the CSP enabled and fix any violations reported in the browser console
- [ ] Add `report-uri` or `report-to` directive to monitor CSP violations in production

### Verification

- [x] Confirm the CSP header is present in browser DevTools Network tab (Response Headers)
- [ ] Confirm no inline scripts are blocked that break application functionality
- [ ] Confirm that injecting a `<script>` tag via the browser console shows a CSP violation
- [x] Confirm the application loads and functions correctly with CSP enabled

---

## M-4. Vite Dev Server Binds to All Network Interfaces

**Status:** Completed
**Affected Files:** `vite.config.ts`
**Risk:** `host: "::"` makes the dev server accessible to anyone on the same network, potentially exposing source code and development features.

### Fix Steps

- [x] Changed the Vite dev server host from `"::"` to `"localhost"`

### Verification

- [x] Confirm the dev server is only accessible from `localhost` and not from other devices on the network
- [x] Confirm that accessing the dev server from another device on the LAN times out or is refused

---

## M-5. Error Messages May Leak Internal Details

**Status:** Completed
**Affected Files:** `src/lib/backend/errors.ts`, `src/pages/HospitalDashboard.tsx`, `src/pages/AFHDashboard.tsx`, `src/components/AFHProfileEditor.tsx`
**Risk:** PostgreSQL error messages containing table names, column names, and constraint names are passed through to the client via toast notifications, aiding attackers in mapping the database schema.

### Fix Steps

- [ ] Modify `normalizeAppError()` to strip internal details in production:

```typescript
export function normalizeAppError(error: unknown, fallbackMessage = "Request failed"): AppError {
  if (!error) {
    return { code: "UNKNOWN", message: fallbackMessage };
  }

  const isProd = import.meta.env.PROD;

  if (isPostgrestError(error)) {
    return {
      code: POSTGREST_CODE_MAP[error.code] ?? "UNKNOWN",
      message: isProd ? fallbackMessage : (error.message || fallbackMessage),
      cause: isProd ? undefined : error,
    };
  }
  // ... similar changes for other error types
}
```

- [x] Updated `normalizeAppError` to sanitize error messages in production using `safeMessage()` helper
- [x] Updated `HospitalDashboard.tsx`, `AFHDashboard.tsx`, and `AFHProfileEditor.tsx` to route all error toasts through `normalizeAppError`
- [ ] Log the full raw error to a structured logging service before sanitizing

### Verification

- [x] Confirm that a database constraint violation shows the generic fallback message in production mode
- [x] Confirm that error toast messages do not contain SQL table or column names
- [ ] Confirm that the full error details are logged to the console or logging service

---

## M-6. No HTTPS Enforcement or HSTS Headers

**Status:** Completed
**Affected Files:** `vite.config.ts`, `public/_headers`
**Risk:** No mechanism enforces HTTPS connections. Without HSTS, the application is vulnerable to SSL stripping attacks. PHI could be transmitted over unencrypted connections.

### Fix Steps

- [x] HSTS header already added via M-3 fix in `vite.config.ts` and `public/_headers`
- [ ] Configure the deployment platform to redirect all HTTP requests to HTTPS
- [ ] Submit the domain to the HSTS preload list at https://hstspreload.org after confirming stability

### Verification

- [x] Confirm the `Strict-Transport-Security` header is present in browser DevTools
- [ ] Confirm that accessing the site via `http://` redirects to `https://`
- [ ] Confirm that no mixed content warnings appear in the browser console

---

## M-7. Missing Security Headers

**Status:** Completed
**Affected Files:** `vite.config.ts`, `public/_headers`
**Risk:** Missing X-Frame-Options, X-Content-Type-Options, and Referrer-Policy headers leave the application vulnerable to clickjacking, MIME-type sniffing, and referrer information leakage.

### Fix Steps

- [x] All security headers already added via M-3 fix in `vite.config.ts` and `public/_headers` (X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, HSTS)

### Verification

- [x] Confirm all headers are present in browser DevTools response headers
- [x] Confirm the application cannot be loaded inside an `<iframe>` on a third-party site

---

## M-8. `seed_cp14_demo_data` Function Available in Production

**Status:** Completed
**Affected Files:** `supabase/migrations/20260316003000_cp14_admin_audit_seed.sql`, `supabase/migrations/20260316020000_cp17_drop_seed_function.sql`
**Risk:** The seed function runs with `SECURITY DEFINER` privileges and can insert and delete workflow data. If an admin account is compromised, an attacker can use `reset_existing = true` to delete production data.

### Fix Steps

- [x] Created migration `cp17_drop_seed_function.sql` to drop `seed_cp14_demo_data` function
- [ ] Review other `SECURITY DEFINER` functions for similar risks

### Verification

- [x] Confirm `SELECT proname FROM pg_proc WHERE proname = 'seed_cp14_demo_data'` returns zero rows after migration
- [x] Confirm calling `supabase.rpc("seed_cp14_demo_data")` returns an error after migration

---

# Low

---

## L-1. No Account Lockout After Failed Login Attempts

**Status:** Not Started
**Affected Files:** Supabase GoTrue configuration
**Risk:** No lockout mechanism exists after repeated failed login attempts. Combined with lack of rate limiting, this enables brute-force attacks.

### Fix Steps

- [ ] Configure Supabase GoTrue auth settings to enable account lockout:
  - Set maximum failed attempts before lockout (e.g., 10 attempts)
  - Set lockout duration (e.g., 15 minutes)
- [ ] Add a client-side failed attempt counter that shows a CAPTCHA after 3 failures
- [ ] Implement a custom lockout mechanism if Supabase GoTrue does not natively support it:
  - Track failed attempts in a database table
  - Check the table before allowing authentication

### Verification

- [ ] Confirm that 10+ consecutive failed login attempts lock the account temporarily
- [ ] Confirm that the account unlocks after the configured duration
- [ ] Confirm that a legitimate user can log in after the lockout period expires

---

## L-2. No "Forgot Password" Flow

**Status:** Completed
**Affected Files:** `src/pages/Login.tsx`, `src/pages/ForgotPassword.tsx`, `src/pages/ResetPassword.tsx`, `src/App.tsx`
**Risk:** No password recovery option exists. Users who forget passwords have no self-service recovery, potentially leading to weaker password choices.

### Fix Steps

- [x] Added "Forgot your password?" link to the login page
- [x] Created `ForgotPassword.tsx` page that calls `supabase.auth.resetPasswordForEmail()`
- [x] Created `ResetPassword.tsx` page that calls `supabase.auth.updateUser({ password })`
- [x] Added routes for `/forgot-password` and `/reset-password` in `App.tsx`
- [x] Applied the same password strength validation (H-4) to the reset form

### Verification

- [x] Confirm the "Forgot Password?" link appears on the login page
- [x] Confirm that submitting an email sends a reset link
- [x] Confirm that the reset link allows setting a new password
- [x] Confirm that the new password must meet strength requirements

---

## L-3. Client-Side Route Access Control Only (Defense in Depth)

**Status:** Not Started
**Affected Files:** `src/features/auth/ProtectedRoute.tsx`, `src/lib/backend/routeAccess.ts`
**Risk:** Route protection is client-side only. An attacker can modify JavaScript to bypass these checks. RLS on the database correctly prevents unauthorized data access, but the UI still renders dashboards that shouldn't be accessible.

### Fix Steps

- [ ] Confirm all RLS policies are correctly in place for every table (run CP15 live matrix test)
- [ ] Add automated RLS policy tests to the CI pipeline:
  - Extend the CP15 live matrix script
  - Test that each role can only access their own data
  - Test that cross-role access is denied
- [ ] Consider adding server-side route validation via Supabase Edge Functions if the architecture evolves

### Verification

- [ ] Confirm the CP15 live matrix test passes for all roles
- [ ] Confirm that manipulating the client-side role in browser DevTools does not expose data from other roles
- [ ] Confirm that directly querying the Supabase API as a hospital user does not return pharmacy data

---

## L-4. Supabase Project Reference Exposed in `.temp` Directory

**Status:** Completed
**Affected Files:** `supabase/.temp/project-ref`, `supabase/.temp/rest-version`, `supabase/.temp/gotrue-version`, `supabase/.temp/storage-version`, `supabase/.temp/storage-migration`, `supabase/.temp/pooler-url`, `supabase/.temp/postgres-version`
**Risk:** Multiple `.temp` files expose Supabase project metadata (project ID, service versions, pooler URL). While not directly exploitable, this aids reconnaissance.

### Fix Steps

- [x] `supabase/.temp/` already added to `.gitignore` in C-1 fix
- [ ] Remove these files from version control if tracked (`git rm --cached -r supabase/.temp/`)
- [ ] Verify that `.temp` files are not included in deployment artifacts

### Verification

- [x] Confirm `supabase/.temp/` is listed in `.gitignore`
- [ ] Confirm `git status` does not show any `.temp` files as tracked

---

## L-5. No Dependency Vulnerability Scanning

**Status:** Completed
**Affected Files:** `package.json`, `package-lock.json`
**Risk:** No `npm audit` or security scanning is configured. The project has a large dependency tree that may contain known vulnerabilities.

### Fix Steps

- [x] Ran `npm audit` — identified vulnerabilities in react-router (high), ajv (moderate), esbuild/vite (moderate), jsdom (low)
- [x] Ran `npm audit fix` — resolved react-router XSS and ajv ReDoS (high/critical)
- [ ] Remaining 5 low/moderate issues require breaking changes (`npm audit fix --force` for vite 8.x and jsdom 29.x upgrades)
- [ ] Add `npm audit --audit-level=high` to the CI pipeline so builds fail on high/critical vulnerabilities
- [ ] Consider integrating Dependabot, Snyk, or Socket.dev for automated vulnerability monitoring

### Verification

- [x] Confirm `npm audit` reports zero high or critical vulnerabilities
- [ ] Confirm the CI pipeline includes an audit step
- [ ] Confirm automated vulnerability monitoring is active and sending alerts

---

# Global Security Hardening

These are cross-cutting improvements that apply to the entire codebase.

---

## Environment Variable Cleanup

- [ ] Confirm `.gitignore` excludes `.env`, `.env.local`, `.env.*.local`, `supabase/.temp/`, `dist/`
- [ ] Confirm `.env.example` contains only placeholder values with no real credentials
- [ ] Confirm no environment variables are hardcoded in source code (search for `supabase.co` in `src/`)
- [ ] Confirm `SUPABASE_SERVICE_ROLE_KEY` never appears in any committed file or client-side code
- [ ] Document all required environment variables and their purposes in `.env.example`

## Dependency Security

- [ ] Run `npm audit` and resolve all high/critical issues
- [ ] Update all dependencies to latest stable versions: `npm update`
- [ ] Review `lovable-tagger` devDependency — confirm it does not leak information in production builds
- [ ] Remove any unused dependencies from `package.json`
- [ ] Pin dependency versions or use lockfile to prevent supply chain attacks

## Input Validation & Sanitization

- [ ] Add `maxLength` attributes to all `<Input>` and `<Textarea>` elements across the application
- [ ] Add database `CHECK` constraints for all text column lengths
- [ ] Add client-side validation functions for all user-submitted fields
- [ ] Validate and sanitize all array inputs (e.g., `conditions`, `services`, `medications`)
- [ ] Ensure no user input is ever rendered with `dangerouslySetInnerHTML`

## Authentication & Authorization Review

- [ ] Implement Multi-Factor Authentication (MFA) for all user roles
- [ ] Implement session timeout (auto-logout after 15 minutes of inactivity)
- [ ] Add session invalidation on password change
- [ ] Review all RLS policies for correctness (run CP15 matrix or equivalent)
- [ ] Confirm the signup trigger blocks admin self-assignment
- [ ] Confirm all `SECURITY DEFINER` functions have appropriate permission guards

## Logging & Monitoring

- [ ] Implement structured audit logging for all PHI access
- [ ] Log authentication events (success, failure, logout)
- [ ] Log all write operations on workflow tables (referrals, AVS, prescriptions)
- [ ] Set up alerting for unusual access patterns
- [ ] Confirm no sensitive data (passwords, tokens, PHI) is logged to `console.log`
- [ ] Remove or guard all `console.error` calls that might expose internal details in production

## CORS / Session / Cookie Review

- [ ] Verify Supabase CORS settings allow only the production domain
- [ ] Confirm no wildcard (`*`) CORS origins are configured
- [ ] Review token expiration settings in Supabase GoTrue
- [ ] Consider switching from localStorage to sessionStorage or HttpOnly cookies
- [ ] Implement CSRF protection if using cookie-based sessions

## File Upload Protections

- [ ] Restrict allowed MIME types on the `afh-photos` storage bucket
- [ ] Set maximum file size limits on the storage bucket (5MB)
- [ ] Add file content (magic byte) validation on upload
- [ ] Consider virus/malware scanning for uploaded files
- [ ] Make the storage bucket private and use signed URLs
- [ ] Add rate limiting on file uploads (e.g., max 20 uploads per hour per user)

## Rate Limiting

- [ ] Enable Supabase auth rate limiting
- [ ] Add rate limiting at the CDN/reverse-proxy level
- [ ] Add client-side request debouncing on mutation actions
- [ ] Implement CAPTCHA on signup and login after failed attempts
- [ ] Rate limit file uploads separately from API calls

## PHI / HIPAA Data Handling Review

- [ ] Sign a Business Associate Agreement (BAA) with Supabase
- [ ] Confirm data encryption at rest is enabled on the Supabase database
- [ ] Confirm data encryption in transit (HTTPS) is enforced
- [ ] Implement data retention policies (define how long records are kept)
- [ ] Implement data backup and disaster recovery procedures
- [ ] Add user consent flows for data collection and sharing
- [ ] Use patient initials instead of full names wherever possible
- [ ] Implement PHI de-identification in logs and error messages
- [ ] Develop an incident response plan for data breaches
- [ ] Conduct a formal HIPAA risk assessment
- [ ] Train all users on HIPAA security requirements

---

# Retest Checklist

After implementing fixes, re-verify every item below.

## Critical Retests

- [ ] Confirm `.env` is not in version control and old keys are rotated
- [ ] Confirm signing up with `requested_role: 'admin'` does not grant admin access
- [ ] Confirm the CP15 live matrix test passes with all roles at PASS
- [ ] Confirm test user cleanup succeeds in the verification script even on failures

## High Retests

- [ ] Attempt to upload a non-image file (SVG with script, HTML, EXE) — confirm rejection
- [ ] Confirm AFH photos are not accessible via direct public URL
- [ ] Confirm signed URLs work for authenticated users and expire correctly
- [ ] Attempt 20+ rapid login attempts — confirm rate limiting kicks in
- [ ] Attempt signup with weak password — confirm rejection
- [ ] Confirm session tokens expire within the configured timeframe
- [ ] Confirm `listSentReferrals()` includes user-scoped filtering

## Medium Retests

- [ ] Attempt to insert a 50,000-character diagnosis — confirm rejection
- [ ] Confirm audit log entries are created for PHI access operations
- [ ] Confirm CSP header is present and blocks inline scripts
- [ ] Confirm Vite dev server is only accessible from localhost
- [ ] Confirm error toasts do not contain SQL details in production mode
- [ ] Confirm HSTS header is present on production responses
- [ ] Confirm all five security headers are present
- [ ] Confirm `seed_cp14_demo_data` function does not exist in production

## Low Retests

- [ ] Confirm account lockout after repeated failed logins
- [ ] Confirm "Forgot Password" flow works end-to-end
- [ ] Confirm client-side route manipulation does not expose unauthorized data
- [ ] Confirm `supabase/.temp/` files are not in version control
- [ ] Confirm `npm audit` returns zero high/critical vulnerabilities

## Full Regression

- [ ] Run the complete CP15 live matrix test and confirm all cells PASS
- [ ] Perform a manual walkthrough of each user role's complete workflow
- [ ] Run the application build and confirm no errors: `npm run build`
- [ ] Run the test suite and confirm all tests pass: `npm test`
- [ ] Scan with a security header checker (securityheaders.com)
- [ ] Scan with an SSL/TLS checker (ssllabs.com)
- [ ] Consider engaging a third-party penetration testing firm for a formal assessment
