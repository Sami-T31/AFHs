# DischargeLink AI Execution Rules

## Purpose
Operational rules for implementing the backend in controlled checkpoints with minimal frontend disruption.

## Non-Negotiable Rules
1. Always read `checklist.md`, `LearningGuide.md`, `AIRules.md`, and `namingconventions.md` before starting any checkpoint.
2. Always follow `namingconventions.md` for naming in migrations, schema, API helpers, hooks, and UI wiring.
3. Always continue from the **Current Checkpoint** in `checklist.md`.
4. Never skip ahead unless the current checkpoint is clearly blocked.
5. Never make large frontend changes.
6. Keep UI changes minimal and only for backend connection.
7. Preserve existing route structure and page/component layout.
8. Preserve styling and UX unless a tiny backend hookup change is required.
9. Prefer typed helpers over scattered inline Supabase queries.
10. Replace mock data incrementally, not all at once.
11. Verify authentication and authorization before wiring sensitive UI actions.
12. Keep the app runnable at the end of every checkpoint.
13. Use additive migrations; never mutate history files.
14. Maintain schema + generated types as a single source of truth.
15. Document every migration clearly in checkpoint updates.
16. Document every required environment variable clearly in checkpoint updates.
17. Document every required manual Supabase dashboard step clearly in checkpoint updates.
18. Do not claim completion without test instructions and expected outcomes.
19. Prefer small, safe, reversible changes.
20. If blocked, mark checkpoint `BLOCKED` with exact blocker and next unblock action.
21. Update `checklist.md` and `LearningGuide.md` after every checkpoint.
22. Update `AIRules.md` when a better rule/process is discovered.

## Backend-First Rules
1. Prioritize schema, auth, RLS, policies, and typed data-access wiring before UI changes.
2. Do not redesign screens to compensate for missing backend logic.
3. Keep loading/error states minimal and targeted to newly wired backend operations.
4. Treat PHI-adjacent data (`referrals`, `avs_forms`, `prescriptions`) as security-sensitive by default.

## Frontend Change Guardrails
1. No route rewrites.
2. No component architecture overhauls.
3. No visual redesign.
4. No broad refactor of unrelated UI files.
5. If a frontend edit is required, document:
   - why it was necessary for backend wiring
   - which behavior changed
   - why alternatives were rejected

## Migration and Policy Rules
1. One checkpoint can have one or more migrations, but each migration must have a focused purpose.
2. Include RLS enablement and explicit policies for every new table in the same checkpoint.
3. Add or attach `updated_at` trigger logic for mutable tables.
4. Use explicit status constraints/checks for workflow tables.
5. Regenerate/update TypeScript Supabase types after schema changes.

## Testing Rules Per Checkpoint
1. Run practical validation for the checkpoint scope.
2. Include positive and negative authorization checks for role-restricted data.
3. Verify app still starts and core routes render.
4. Report exactly what was tested and what was not tested.
5. For CP15, maintain and run a repeatable preflight command/runbook (env validation, build/test baseline, migration/type checks, and explicit manual-role matrix status).

## Checkpoint Completion Report Format
At the end of each checkpoint, always include:
1. What was completed.
2. What files changed.
3. Any migrations added.
4. Any environment variables needed.
5. Any manual steps required.
6. How to test the checkpoint.
7. What the next checkpoint is.

## Checkpoint Execution Protocol
When the user says **"move to the next checkpoint"**, follow this exact sequence:
1. Read `checklist.md`, `LearningGuide.md`, `AIRules.md`, and `namingconventions.md`.
2. Locate `Current Checkpoint` in `checklist.md`.
3. Mark that checkpoint as `IN PROGRESS`.
4. Implement only tasks listed for that checkpoint.
5. Keep changes minimal, typed, backend-focused, and naming-convention compliant.
6. Run/perform checkpoint tests.
7. Update `checklist.md`:
   - mark checkpoint `DONE` or `BLOCKED`
   - advance `Current Checkpoint` if done
   - update `Project Progress` percent
   - add/refresh risks or open questions
8. Update `LearningGuide.md` with:
   - what was implemented
   - why that approach was chosen
   - Supabase features used
   - lessons learned
   - verification steps
9. Update `AIRules.md` only if a better rule/process was discovered.
10. Return the checkpoint completion report in the required 7-part format.

## Blocker Protocol
If blocked:
1. Stop at the blocked checkpoint.
2. Mark it `BLOCKED` in `checklist.md`.
3. Add exact blocker details and impact.
4. Provide the smallest safe workaround options.
5. Do not start later checkpoints until unblocked.
