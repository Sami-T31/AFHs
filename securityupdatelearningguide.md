# Security Update Learning Guide — DischargeLink

**Purpose:** This document tracks every security fix applied to the DischargeLink codebase, explains the vulnerability, the remediation, and the secure coding pattern going forward.

**Workflow:** Each fix corresponds to an item in `securitychecklist.md`. Fixes are applied one at a time, top to bottom by severity.

---

# Security Fix Implementation Log

---

## Fix: C-1 — Live Supabase Credentials Committed in `.env`

### Vulnerability

The project's `.gitignore` did not exclude `.env` or `supabase/.temp/`. The `.env` file contains live Supabase credentials (project URL, anon key). If this repository were pushed to a remote (GitHub, GitLab, etc.), those credentials would be publicly visible, allowing anyone to target the live Supabase instance, enumerate users, or call the API with the anon key.

### Where it existed

- `.env` — contains `VITE_SUPABASE_URL`, `VITE_SUPABASE_PROJECT_ID`, and `VITE_SUPABASE_PUBLISHABLE_KEY` with real values
- `supabase/.temp/project-ref` — contains the raw Supabase project ID
- `.gitignore` — existed but was missing entries for `.env` and `supabase/.temp/`

### What was changed

Added three new sections to `.gitignore`:

```gitignore
# Environment secrets — never commit real credentials
.env
.env.local
.env.*.local

# Supabase local metadata
supabase/.temp/
```

These entries ensure that `.env` files (which hold real secrets) and the `supabase/.temp/` directory (which holds project metadata like the project ID and service versions) are never tracked by git.

### Why the fix works

Git uses `.gitignore` to determine which files should be excluded from version control. By listing `.env` and `supabase/.temp/` in `.gitignore`:

1. **New clones** will never receive these files — developers must create their own `.env` from `.env.example`.
2. **Future `git add` commands** will skip these paths automatically.
3. **The blast radius** of accidental pushes is reduced — secrets stay local.

This follows the **principle of least privilege for source control**: only code and configuration templates belong in the repository, never runtime secrets.

### Secure pattern going forward

- **Never commit `.env` files.** Always use `.env.example` with placeholder values as a template.
- **Always verify `.gitignore`** includes secret file patterns before the first commit of any project.
- **Rotate any key** that was ever committed, even briefly — git history is permanent unless force-rewritten.
- **Use environment-specific secrets management** (CI/CD secret stores, Vercel/Netlify environment variables) for production deployments.

### Code Example

**Before** (`.gitignore` — missing secret exclusions):

```gitignore
node_modules
dist
dist-ssr
*.local
```

**After** (`.gitignore` — secrets excluded):

```gitignore
node_modules
dist
dist-ssr
*.local

# Environment secrets — never commit real credentials
.env
.env.local
.env.*.local

# Supabase local metadata
supabase/.temp/
```

### Remaining manual steps

The following items require manual action outside the codebase and are marked as pending in `securitychecklist.md`:

- Rotate the Supabase anon key via the Supabase dashboard (**Settings > API**)
- Update the local `.env` with the new rotated key
- If a git history exists, run `git rm --cached .env` and audit history with `trufflehog`

---

## Fix: C-2 — Admin Role Self-Assignment in Early Migrations

### Vulnerability

The `handle_new_user_profile()` trigger function — defined in migrations CP03 and CP04 — accepted `requested_role = 'admin'` from the `raw_user_meta_data` JSON supplied during `supabase.auth.signUp()`. This meant any user could pass `{ data: { requested_role: 'admin' } }` in their signup call and receive the `admin` role, granting full cross-tenant visibility and write access to every workflow table.

The CP03 backfill query had the same flaw: it would assign `admin` to existing users whose metadata contained `requested_role: 'admin'`.

CP12 already replaced the function with a hardened version that omits the admin case, but the earlier migrations remained dangerous for fresh database deployments where migrations run sequentially.

### Where it existed

- `supabase/migrations/20260315163300_cp03_profiles_and_roles.sql`
  - Trigger function `handle_new_user_profile()` — line with `WHEN requested_role_text = 'admin' THEN 'admin'::public.app_role`
  - Backfill `INSERT INTO public.profiles` — line with `WHEN ... = 'admin' THEN 'admin'::public.app_role`
- `supabase/migrations/20260315164800_cp04_core_profile_tables.sql`
  - Trigger function `handle_new_user_profile()` — same admin case line

### What was changed

Removed the `WHEN requested_role_text = 'admin' THEN 'admin'::public.app_role` line from all three locations:

1. The trigger function in CP03
2. The backfill query in CP03
3. The trigger function in CP04

Now all three locations fall through to `ELSE 'patient'::public.app_role` when a user requests `admin`. The CP12 migration (which was already correct) remains the final active version at runtime, providing defense in depth.

### Why the fix works

This implements the **principle of least privilege** at the database layer. The `admin` role should only be assignable through a deliberate, audited administrative action — never through self-service signup metadata. By removing the `admin` case from the `CASE` expression:

1. Fresh deployments never have a window where the trigger allows admin self-assignment.
2. The `ELSE` clause maps any unrecognized role (including `admin`) to `patient` — the least-privileged role.
3. Even if CP12 were accidentally skipped or reverted, the earlier migrations are now safe.

### Secure pattern going forward

- **Never trust client-supplied role claims.** Roles with elevated privileges must be assigned through a server-side administrative workflow, not from user-controlled metadata.
- **Apply the allowlist pattern for role assignment:** explicitly list only the roles a user is allowed to self-select. Everything else maps to the lowest-privilege default.
- **Apply defense in depth across migration versions:** if a later migration hardens a function, backport the fix to earlier migrations so sequential re-application stays safe.

### Code Example

**Before** (CP03 and CP04 trigger function):

```sql
selected_role := CASE
  WHEN requested_role_text = 'hospital' THEN 'hospital'::public.app_role
  WHEN requested_role_text = 'afh_owner' THEN 'afh_owner'::public.app_role
  WHEN requested_role_text = 'patient'  THEN 'patient'::public.app_role
  WHEN requested_role_text = 'pharmacy' THEN 'pharmacy'::public.app_role
  WHEN requested_role_text = 'admin'    THEN 'admin'::public.app_role   -- DANGEROUS
  ELSE 'patient'::public.app_role
END;
```

**After** (CP03 and CP04 trigger function):

```sql
-- Admin role is never assignable via signup metadata; defaults to patient.
selected_role := CASE
  WHEN requested_role_text = 'hospital' THEN 'hospital'::public.app_role
  WHEN requested_role_text = 'afh_owner' THEN 'afh_owner'::public.app_role
  WHEN requested_role_text = 'patient'  THEN 'patient'::public.app_role
  WHEN requested_role_text = 'pharmacy' THEN 'pharmacy'::public.app_role
  ELSE 'patient'::public.app_role
END;
```

### Remaining manual steps

- Run the admin audit query against the live database to check for any users who already received the admin role through self-assignment
- Revoke any unauthorized admin roles found

---

## Fix: C-3 — Hardcoded Test Password in Verification Script

### Vulnerability

The CP15 live matrix verification script (`cp15_live_matrix.mjs`) contained a hardcoded password (`Cp15!Matrix#2026`) used for creating temporary test users against the live Supabase instance. If the script failed mid-run and cleanup did not execute, the test accounts would persist with a publicly known password. Additionally, there was no guard preventing accidental execution against a production environment.

### Where it existed

- `scripts/verification/cp15_live_matrix.mjs`
  - Line 51: `const password = "Cp15!Matrix#2026";` — static, publicly visible password
  - No production environment guard existed anywhere in the script

### What was changed

Two changes were made:

1. **Replaced the hardcoded password** with a cryptographically random string generated fresh on every run using `node:crypto`:

```javascript
import { randomBytes } from "node:crypto";
const password = randomBytes(32).toString("base64url");
```

2. **Added a production environment guard** that checks `VITE_SUPABASE_PROJECT_ID` against a configurable blocklist of production project IDs. If the current project matches, the script exits immediately before creating any users.

### Why the fix works

- **Random passwords** mean that even if cleanup fails and test accounts survive, an attacker cannot log in to them — the password is never stored, logged, or reused. Each run generates a unique 32-byte (256-bit) random string, making brute force infeasible.
- **The environment guard** prevents the most dangerous accident: running a test script that creates/deletes real auth users against a production database. The blocklist approach is configurable via the `CP15_BLOCKED_PROJECT_IDS` environment variable.
- **The existing `finally` block** in `run()` already guaranteed `cleanupUsers()` runs even on exceptions — this was verified as already correct.

### Secure pattern going forward

- **Never hardcode credentials** in scripts, tests, or source code — even for "temporary" or "test" purposes.
- **Always generate secrets dynamically** using `crypto.randomBytes()` or equivalent.
- **Add environment guards** to any script that performs destructive operations (user creation/deletion, data mutation) against a live database.
- **Treat test infrastructure as production attack surface** — test scripts with service role keys are as dangerous as any production admin tool.

### Code Example

**Before:**

```javascript
const password = "Cp15!Matrix#2026";
```

**After:**

```javascript
import { randomBytes } from "node:crypto";

const BLOCKED_PROJECT_IDS = (process.env.CP15_BLOCKED_PROJECT_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);
const currentProjectId = process.env.VITE_SUPABASE_PROJECT_ID || "";
if (BLOCKED_PROJECT_IDS.includes(currentProjectId)) {
  console.error(`[CP15] Refusing to run against blocked project: ${currentProjectId}`);
  process.exit(1);
}

const password = randomBytes(32).toString("base64url");
```

### Remaining manual steps

- Move `SUPABASE_SERVICE_ROLE_KEY` out of `.env.example` documentation and into CI/CD secrets only
- Set the `CP15_BLOCKED_PROJECT_IDS` environment variable in production CI to include the production project ID

---

## Fix: H-1 — No Server-Side File Type Validation for Photo Uploads

### Vulnerability

The `uploadAFHPhoto()` function accepted any file without checking its extension, MIME type, or size. An attacker could bypass any UI-level restrictions and upload malicious files (SVG with embedded `<script>`, HTML, executables) directly through the Supabase storage API. Since the `afh-photos` bucket is public, uploaded files are served directly to browsers, enabling stored XSS attacks.

### Where it existed

- `src/features/afh/api.ts` — `uploadAFHPhoto()` function

### What was changed

Added three layers of validation before the storage upload call:

1. **File extension allowlist** — only `jpg`, `jpeg`, `png`, `webp`, `gif` are accepted.
2. **MIME type allowlist** — only `image/jpeg`, `image/png`, `image/webp`, `image/gif` are accepted.
3. **File size limit** — rejects files exceeding 5MB.
4. **Explicit `contentType`** — passes `file.type` to Supabase storage so the file is stored and served with the correct `Content-Type` header, preventing MIME-sniffing attacks.

### Why the fix works

Defense in depth: extension checks catch renamed files, MIME type checks catch spoofed extensions, and the size limit prevents resource exhaustion. Even though Supabase dashboard bucket settings can also restrict MIME types (a remaining manual step), having validation in the application code means the user gets clear error messages before the upload is even attempted, and the restriction is enforced regardless of Supabase bucket configuration.

### Secure pattern going forward

- **Never trust the client** for security-critical validation — always validate file type, MIME type, and size in the code that performs the upload.
- **Use allowlists, not denylists** — explicitly list acceptable types rather than trying to block dangerous ones.
- **Pass explicit `contentType`** to storage services so files are served with the correct headers.
- **Consider magic-byte validation** for maximum assurance that file content matches the declared type.

### Code Example

**Before:**

```typescript
export async function uploadAFHPhoto(userId: string, file: File) {
  const ext = file.name.split(".").pop();
  const storagePath = `${userId}/${Date.now()}-...${ext}`;
  await supabase.storage.from("afh-photos").upload(storagePath, file);
  // ...
}
```

**After:**

```typescript
const ALLOWED_PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "gif"];
const ALLOWED_PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024;

export async function uploadAFHPhoto(userId: string, file: File) {
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  if (!ALLOWED_PHOTO_EXTENSIONS.includes(ext)) { throw ... }
  if (!ALLOWED_PHOTO_MIME_TYPES.includes(file.type)) { throw ... }
  if (file.size > MAX_PHOTO_SIZE_BYTES) { throw ... }

  await supabase.storage.from("afh-photos").upload(storagePath, file, {
    contentType: file.type,
  });
}
```

### Remaining manual steps

- Configure the `afh-photos` Supabase bucket to restrict allowed MIME types and set 5MB max file size in the dashboard
- Consider adding magic-byte validation for content verification
- Consider serving uploaded files with `Content-Disposition: attachment` headers via an Edge Function proxy

---

## Fix: H-2 — AFH Photos Bucket is Publicly Readable — PHI Risk

### Vulnerability

The `afh-photos` storage bucket was configured with `public = true` and a blanket public-read policy. Every uploaded photo was accessible via a direct, permanent URL with no authentication required. In a healthcare application handling AFH (Adult Family Home) data, photos could inadvertently contain PHI-identifiable content, creating a HIPAA violation.

### Where it existed

- `supabase/migrations/20260315233000_cp11_storage_policy_hardening.sql` — bucket created with `public = true` and a public SELECT policy
- `src/features/afh/api.ts` — `uploadAFHPhoto()` used `getPublicUrl()` to generate permanent public URLs

### What was changed

1. **Made the bucket private** — changed `public = true` to `public = false` in the migration.
2. **Replaced the public read policy** — removed `"Public read for afh-photos objects"` and created `"Authenticated users can read afh-photos objects"` requiring `auth.uid() IS NOT NULL`.
3. **Switched to signed URLs** — `uploadAFHPhoto()` now uses `createSignedUrl()` with a 1-hour expiry instead of `getPublicUrl()`.
4. **Added `getSignedPhotoUrl()` helper** — generates signed URLs from storage paths for use when loading photos from the database.
5. **Updated `listAFHPhotos()`** — enriches database results with a `signedUrl` field so the frontend can display them without public access.

### Why the fix works

- **Private bucket** means Supabase Storage returns 403 for any unauthenticated request, even with the exact URL.
- **Authenticated read policy** ensures only logged-in users can access photo objects.
- **Signed URLs** are time-limited (1 hour default), include a cryptographic signature, and cannot be guessed or enumerated. Even if shared, they expire.
- **Defense in depth**: bucket-level privacy, RLS policy, and application-level signed URL generation all reinforce each other.

### Secure pattern going forward

- **Default to private buckets** in any healthcare application. Only use public buckets for truly public assets (favicons, marketing images).
- **Always use signed URLs** for user-uploaded content. Set expiry based on use case (1h for display, shorter for downloads).
- **Never generate permanent public URLs** for user content, especially in HIPAA-scoped applications.

### Code Example

**Before (migration):**

```sql
INSERT INTO storage.buckets (id, name, public)
VALUES ('afh-photos', 'afh-photos', true);

CREATE POLICY "Public read for afh-photos objects"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'afh-photos');
```

**After (migration):**

```sql
INSERT INTO storage.buckets (id, name, public)
VALUES ('afh-photos', 'afh-photos', false)
ON CONFLICT (id) DO UPDATE SET public = false;

CREATE POLICY "Authenticated users can read afh-photos objects"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'afh-photos' AND auth.uid() IS NOT NULL);
```

**Before (API):**

```typescript
const { data } = supabase.storage.from("afh-photos").getPublicUrl(storagePath);
return { publicUrl: data.publicUrl };
```

**After (API):**

```typescript
const { data } = await supabase.storage
  .from("afh-photos")
  .createSignedUrl(storagePath, 3600);
return { publicUrl: data.signedUrl };
```

### Remaining manual steps

- Apply `UPDATE storage.buckets SET public = false WHERE id = 'afh-photos'` on the live database if the migration has already been applied
- Drop the old public policy on the live database and create the new authenticated policy
- Add a photo moderation/review process for uploaded content

---

## Fix: H-3 — No Rate Limiting on Any Endpoint

### Vulnerability

No rate limiting existed anywhere in the application. Authentication forms (login, signup) could be submitted repeatedly without any cooldown. This enabled brute-force password attacks, credential stuffing, and spam account creation.

### Where it existed

- `src/pages/Login.tsx` — login form had no submission throttling
- `src/pages/Signup.tsx` — signup form had no submission throttling
- Server-side rate limiting was not configured in Supabase

### What was changed

1. **Created a reusable `useThrottledAction` hook** (`src/hooks/use-throttled-action.ts`) that wraps any async action with a cooldown period. During the cooldown, subsequent invocations are silently ignored and the submit button is disabled.
2. **Applied throttling to Login** — 2-second cooldown after each login attempt.
3. **Applied throttling to Signup** — 3-second cooldown after each signup attempt.
4. **Disabled submit buttons** during the throttle window using the `isThrottled` state.

### Why the fix works

Client-side throttling prevents accidental double-submissions and reduces the rate of automated attacks from the browser. The `useThrottledAction` hook uses a post-completion timer: after the action finishes (success or failure), a cooldown prevents re-invocation. The submit button is also disabled during this window for clear UX feedback.

This is a **defense-in-depth layer** — it does not replace server-side rate limiting but complements it. Automated attackers can bypass client-side throttling, which is why server-side configuration (Supabase auth rate limits, CDN WAF rules) remains a critical manual step.

### Secure pattern going forward

- **Always throttle mutation buttons** (submit, send, create, delete) on the client side.
- **Server-side rate limiting is mandatory** — never rely solely on client-side controls.
- **Use CDN-level WAF rules** (Cloudflare, Vercel) as the first line of defense against automated attacks.
- **Add CAPTCHA** on authentication forms after repeated failures.

### Code Example

**Before:**

```typescript
const handleLogin = async (e: React.FormEvent) => {
  e.preventDefault();
  setSubmitting(true);
  try { await signIn(email, password); }
  finally { setSubmitting(false); }
};
```

**After:**

```typescript
import { useThrottledAction } from "@/hooks/use-throttled-action";

const doLogin = useCallback(async () => { /* ... */ }, [deps]);
const { throttled: handleLoginThrottled, isThrottled } = useThrottledAction(doLogin, 2000);

const handleLogin = async (e: React.FormEvent) => {
  e.preventDefault();
  await handleLoginThrottled();
};

// Button disabled when throttled
<Button disabled={submitting || isThrottled}>Sign In</Button>
```

### Remaining manual steps

- Enable Supabase auth rate limits in the dashboard (5 login attempts/min, 3 signups/hour per IP)
- Deploy CDN/WAF with API rate limiting rules (60 req/min authenticated, 20 req/min unauthenticated)
- Add CAPTCHA (Cloudflare Turnstile) to login/signup after 3 failed attempts
- Apply the `useThrottledAction` hook to other mutation actions (referral send, prescription create, AVS send)

---

## Fix: H-4 — No Password Strength Enforcement

### Vulnerability

The signup form only checked that the password field was non-empty. Supabase GoTrue defaults to a 6-character minimum, which is inadequate for a healthcare application. Users could set trivially weak passwords like "123456" or "password", leaving accounts vulnerable to brute-force and credential stuffing attacks.

### Where it existed

- `src/pages/Signup.tsx` — no password validation before calling `signUp()`

### What was changed

1. **Added `validatePassword()` function** that checks five criteria: minimum 12 characters, at least one lowercase letter, uppercase letter, digit, and special character.
2. **Added real-time validation feedback** — as the user types, unmet requirements are displayed as an inline list below the password field. When all requirements are met, a green success message appears.
3. **Added validation gate before signup** — `doSignup()` now calls `validatePassword()` and blocks submission with a toast if any criteria are unmet.

### Why the fix works

NIST SP 800-63B recommends passwords of at least 8 characters with complexity requirements for sensitive systems. For HIPAA-scoped healthcare applications, 12+ characters with multi-class requirements provides a strong baseline. The real-time visual feedback encourages users to create strong passwords without frustration, and the validation gate prevents weak passwords from ever reaching the server.

### Secure pattern going forward

- **Enforce password strength on both client and server** — always configure Supabase GoTrue minimum password length in addition to client-side validation.
- **Show real-time feedback** to guide users toward strong passwords.
- **Consider `zxcvbn`** for entropy-based strength estimation that accounts for dictionary words and patterns.

### Code Example

**Before:**

```typescript
if (!name || !email || !password) {
  toast.error("Please complete all required fields.");
  return;
}
await signUp({ email, password, ... });
```

**After:**

```typescript
const validatePassword = (pw: string): string[] => {
  const errors: string[] = [];
  if (pw.length < 12) errors.push("At least 12 characters");
  if (!/[a-z]/.test(pw)) errors.push("At least one lowercase letter");
  if (!/[A-Z]/.test(pw)) errors.push("At least one uppercase letter");
  if (!/\d/.test(pw)) errors.push("At least one number");
  if (!/[!@#$%^&*()...]/.test(pw)) errors.push("At least one special character");
  return errors;
};

const errors = validatePassword(password);
if (errors.length > 0) {
  toast.error("Password requirements not met: " + errors.join(", "));
  return;
}
```

### Remaining manual steps

- Configure Supabase GoTrue minimum password length to 12 characters via the Supabase dashboard (Authentication > Settings)
- Consider integrating HaveIBeenPwned breach checking

---

## Fix: H-5 — Session Tokens Stored in localStorage — XSS Token Theft Risk

### Vulnerability

The Supabase client was configured with `storage: localStorage`, which persists auth tokens across browser sessions and tabs. Since `localStorage` is accessible to any JavaScript running in the page context, any XSS vulnerability would allow an attacker to steal tokens and impersonate the user indefinitely.

### Where it existed

- `src/integrations/supabase/client.ts` — `storage: localStorage`

### What was changed

Switched from `localStorage` to `sessionStorage`. Tokens are now scoped to the browser tab and automatically cleared when the tab closes.

### Why the fix works

- **`sessionStorage` is tab-scoped** — each tab gets its own isolated storage. Tokens in one tab cannot be read by scripts in another tab.
- **Tokens are cleared on tab close** — reduces the window of exposure. If a user walks away from their computer, closing the browser clears all session tokens.
- **Reduces XSS impact** — while `sessionStorage` is still accessible to JavaScript in the same tab, the reduced persistence window limits the damage an attacker can cause with a stolen token.

### Secure pattern going forward

- **Never use `localStorage` for auth tokens** in healthcare/sensitive applications.
- **Prefer `sessionStorage`** or, ideally, **httpOnly cookies** with the Supabase PKCE auth flow for production.
- **Configure short token expiration** — 1-hour access tokens, 7-day refresh tokens.
- **Implement CSP headers** to minimize the XSS attack surface that enables token theft.

### Code Example

**Before:**

```typescript
export const supabase = createClient<Database>(url, key, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
  }
});
```

**After:**

```typescript
export const supabase = createClient<Database>(url, key, {
  auth: {
    storage: sessionStorage,
    persistSession: true,
    autoRefreshToken: true,
  }
});
```

### Remaining manual steps

- Evaluate switching to Supabase PKCE auth flow with httpOnly cookies for production
- Configure short token expiration (1h access, 7d refresh) in Supabase GoTrue settings
- Enable automatic token rotation on refresh
- Add strict CSP headers (see M-3) to minimize XSS attack surface

---

## Fix: H-6 — `listSentReferrals()` Does Not Filter by Current User

### Vulnerability

`listSentReferrals()` fetched all referrals from the `referrals` table without filtering by the current hospital's profile ID. It relied entirely on RLS policies for access control. If RLS policies were accidentally dropped or misconfigured during a migration, all referrals — including other hospitals' patient PHI — would become visible.

### Where it existed

- `src/features/referrals/api.ts` — `listSentReferrals()` had no `.eq()` filter
- `src/features/referrals/queries.ts` — `useSentReferralsQuery()` accepted a boolean instead of a profile ID
- `src/pages/HospitalDashboard.tsx` and `src/components/hospital/HospitalTabs.tsx` — call sites passed `Boolean(user)` instead of a hospital profile ID

### What was changed

1. **`listSentReferrals(hospitalProfileId: string)`** — now requires `hospitalProfileId` and filters with `.eq("hospital_profile_id", hospitalProfileId)`.
2. **`useSentReferralsQuery(hospitalProfileId?: string)`** — accepts an optional hospital profile ID; the query is disabled until the ID is available.
3. **All call sites updated** — now pass `hospitalProfile?.id` instead of a boolean.

### Why the fix works

This implements **application-level access control** as defense in depth alongside RLS. Even if RLS policies are accidentally dropped, the application query itself only requests referrals belonging to the current hospital. This is the principle of **least privilege at every layer**: the database enforces access control (RLS), and the application reinforces it (explicit filter).

### Secure pattern going forward

- **Never rely solely on RLS for data scoping** — always add explicit filters in application queries.
- **Require entity IDs in query functions** — make the function signature enforce scoping by requiring the owner/tenant ID as a parameter.
- **Disable queries until scope is known** — use React Query's `enabled` flag to prevent premature unscoped fetches.

### Code Example

**Before:**

```typescript
export async function listSentReferrals() {
  const { data } = await supabase.from("referrals").select(`...`).order(...);
  return data;
}
```

**After:**

```typescript
export async function listSentReferrals(hospitalProfileId: string) {
  const { data } = await supabase.from("referrals").select(`...`)
    .eq("hospital_profile_id", hospitalProfileId)
    .order(...);
  return data;
}
```

### Remaining manual steps

- Audit `listAFHProfiles()`, `listAFHPhotos()`, and `listPharmacyDirectory()` for similar missing filters
- Test with two separate hospital accounts to confirm cross-tenant isolation

---

## Fix: M-1 — No Input Length Validation on PHI Fields

### Vulnerability

Text fields (diagnosis, medications, care_instructions, notes, patient_display_name) had no length limits. An attacker could submit extremely large payloads causing database bloat, potential denial-of-service, and memory exhaustion.

### What was changed

1. **Created `src/lib/backend/validation.ts`** with a reusable `assertMaxLength(value, maxLength, fieldLabel)` helper.
2. **Added client-side validation** to `createReferral()`, `createAvsForm()`, `createPrescription()`, and `upsertAFHProfile()`.
3. **Created migration `cp16_text_length_constraints.sql`** with 12 database-level `CHECK` constraints across `referrals`, `avs_forms`, `prescriptions`, and `afh_profiles`.

### Why the fix works

Defense in depth: client-side validation gives fast feedback, database constraints provide a hard ceiling that cannot be bypassed.

### Remaining manual steps

- Add `maxLength` attributes to UI input/textarea elements

---

## Fix: M-2 — No Audit Logging for PHI Access — HIPAA Violation

### Vulnerability

HIPAA requires audit trails for all PHI access. No logging existed for who viewed patient records, when data was accessed, or failed access attempts.

### What was changed

Created migration `cp18_audit_log_table.sql` with an append-only `audit_log` table. The table has:
- Indexes for efficient querying by user, resource, and time
- RLS policies: only admins can read, authenticated users can insert their own entries, no one can update or delete entries
- Immutable design enforced at the database level via `USING (false)` policies on UPDATE and DELETE

### Remaining manual steps

- Add audit logging calls to all PHI access functions
- Log authentication events (login, logout, signup)
- Set up alerting for unusual access patterns

---

## Fix: M-3 — No Content Security Policy (CSP) Headers

### Vulnerability

No Content Security Policy or security headers were configured, leaving the application vulnerable to XSS, clickjacking, MIME-sniffing, and SSL stripping attacks.

### What was changed

1. Added six security headers to `vite.config.ts` via `server.headers` for development
2. Created `public/_headers` for production deployment (Netlify/Vercel format)

Headers added: CSP (restricting resource loading to self and Supabase), X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy, and HSTS.

### Remaining manual steps

- Test the application with CSP enabled and fix any browser console violations
- Add `report-uri` directive for CSP violation monitoring

---

## Fix: M-4 — Vite Dev Server Binds to All Network Interfaces

### Vulnerability

`host: "::"` in `vite.config.ts` made the dev server accessible to anyone on the same network, exposing source code and development features.

### What was changed

Changed `host: "::"` to `host: "localhost"` so the dev server only accepts connections from the local machine.

---

## Fix: M-5 — Error Messages May Leak Internal Details

### Vulnerability

Raw PostgreSQL error messages (table names, column names, constraint names) were passed through to the UI via toast notifications, aiding attackers in mapping the database schema.

### What was changed

1. Updated `normalizeAppError` in `errors.ts` with a `safeMessage()` helper that returns only the generic fallback in production
2. Updated `HospitalDashboard.tsx`, `AFHDashboard.tsx`, and `AFHProfileEditor.tsx` to route all error toasts through `normalizeAppError`

---

## Fix: M-6 — No HTTPS Enforcement or HSTS Headers

### What was changed

HSTS header (`Strict-Transport-Security: max-age=31536000; includeSubDomains`) was already added as part of the M-3 fix in both `vite.config.ts` and `public/_headers`.

### Remaining manual steps

- Configure the deployment platform to redirect HTTP to HTTPS
- Submit domain to HSTS preload list

---

## Fix: M-7 — Missing Security Headers

### What was changed

All five security headers (X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, HSTS) were already added as part of the M-3 fix.

---

## Fix: M-8 — `seed_cp14_demo_data` Function Available in Production

### Vulnerability

The seed function ran with `SECURITY DEFINER` privileges and could insert/delete workflow data. If an admin account is compromised, an attacker could use it to delete production data.

### What was changed

Created migration `cp17_drop_seed_function.sql` that drops the `seed_cp14_demo_data` function entirely.

---

## Fix: L-2 — No "Forgot Password" Flow

### Vulnerability

No password recovery option existed, potentially leading to weaker password choices or support burden.

### What was changed

1. Created `ForgotPassword.tsx` — email form calling `supabase.auth.resetPasswordForEmail()` with a deliberately vague success message (doesn't reveal if account exists)
2. Created `ResetPassword.tsx` — new password form with the same H-4 strength validation, calling `supabase.auth.updateUser()`
3. Added "Forgot your password?" link to `Login.tsx`
4. Added public routes in `App.tsx`

---

## Fix: L-4 — Supabase Project Reference Exposed in `.temp` Directory

### What was changed

Already addressed in C-1 fix — `supabase/.temp/` is in `.gitignore`. No additional changes needed.

---

## Fix: L-5 — No Dependency Vulnerability Scanning

### What was changed

1. Ran `npm audit` — identified vulnerabilities in react-router (high XSS), ajv (moderate ReDoS), esbuild/vite (moderate), jsdom (low)
2. Ran `npm audit fix` — resolved high and critical vulnerabilities
3. Remaining 5 low/moderate issues require breaking dependency upgrades

### Remaining manual steps

- Add `npm audit --audit-level=high` to CI pipeline
- Configure Dependabot or Snyk for automated monitoring
