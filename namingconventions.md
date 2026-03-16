# DischargeLink Naming Conventions

## Purpose
Single source of truth for naming style across schema, code, and migrations.

## General Rules
1. Use clear, domain-first names (`referrals`, `avs_forms`, `hospital_profiles`).
2. Avoid abbreviations unless already standard in the project (`AFH`, `AVS`).
3. Keep names consistent across DB schema, TypeScript types, hooks, and UI labels.

## SQL / Database Naming
1. Tables: plural `snake_case` (`avs_forms`, `patient_profiles`).
2. Columns: `snake_case` (`created_at`, `review_status`, `hospital_profile_id`).
3. Foreign keys: `<table>_<column>_fkey` (Postgres default style).
4. Indexes: `idx_<table>_<column_or_purpose>` (`idx_referrals_status`).
5. Functions: action-oriented `snake_case` (`set_avs_form_status_audit_columns`).
6. Triggers: `trg_<table>_<purpose>` (`trg_avs_forms_status_audit`).
7. Policies: human-readable quoted names with actor + action scope.

## Migration File Naming
1. Format: `<timestamp>_<checkpoint>_<purpose>.sql`.
2. Use lowercase `snake_case` for the purpose segment.
3. Keep names specific and focused to the migration contents.

## TypeScript / React Naming
1. Files:
   - Components: `PascalCase.tsx` (`AFHCard.tsx`)
   - Feature modules/utilities: lowercase (`api.ts`, `queries.ts`, `types.ts`)
2. Variables/functions: `camelCase`.
3. Types/interfaces/components: `PascalCase`.
4. Constants: `UPPER_SNAKE_CASE` for true constants; otherwise `camelCase` in module scope.
5. Query hooks: `use<Domain><Action>Query` / `use<Domain><Action>Mutation`.
6. Query keys: domain grouped in `queryKeys` with stable, descriptive segments.

## Status Values
1. Persist status values as lowercase enum values in DB (`pending`, `reviewed`).
2. Convert to display labels in UI (`Pending`, `Reviewed`) without changing stored values.

## Enforcement
1. Follow this file for every new checkpoint change.
2. If an exception is required, document it in the checkpoint notes and explain why.
