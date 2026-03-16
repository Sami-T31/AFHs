# CP14 Seed Workflow

Use this optional seed flow to generate realistic cross-table data for admin QA.

## Preconditions
- CP14 migration has been applied.
- At least one row exists in each of:
  - `public.hospital_profiles`
  - `public.afh_profiles`
  - `public.pharmacy_profiles`
  - `public.patient_profiles`

## Run
- Keep existing seed-tagged rows and insert missing records:
```sql
select public.seed_cp14_demo_data(false);
```

- Reset seed-tagged rows first, then recreate:
```sql
select public.seed_cp14_demo_data(true);
```

## Seed markers
- Referrals: `notes LIKE 'CP14_SEED:%'`
- AVS forms: `diagnosis LIKE 'CP14_SEED:%'`
- Prescriptions: `notes LIKE 'CP14_SEED:%'`
