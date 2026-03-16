-- CP-16  Input length constraints on PHI / text fields
-- Defence-in-depth: client validates first, DB enforces as a hard ceiling.

ALTER TABLE public.referrals
  ADD CONSTRAINT referrals_notes_max_length CHECK (length(notes) <= 5000);
ALTER TABLE public.referrals
  ADD CONSTRAINT referrals_patient_display_name_max CHECK (length(patient_display_name) <= 500);
ALTER TABLE public.referrals
  ADD CONSTRAINT referrals_patient_initials_max CHECK (length(patient_initials) <= 20);

ALTER TABLE public.avs_forms
  ADD CONSTRAINT avs_forms_diagnosis_max_length CHECK (length(diagnosis) <= 5000);
ALTER TABLE public.avs_forms
  ADD CONSTRAINT avs_forms_medications_max_length CHECK (length(medications) <= 5000);
ALTER TABLE public.avs_forms
  ADD CONSTRAINT avs_forms_care_instructions_max_length CHECK (length(care_instructions) <= 10000);

ALTER TABLE public.prescriptions
  ADD CONSTRAINT prescriptions_notes_max_length CHECK (length(notes) <= 5000);

ALTER TABLE public.afh_profiles
  ADD CONSTRAINT afh_profiles_name_max CHECK (length(name) <= 500);
ALTER TABLE public.afh_profiles
  ADD CONSTRAINT afh_profiles_description_max CHECK (length(description) <= 5000);
ALTER TABLE public.afh_profiles
  ADD CONSTRAINT afh_profiles_address_max CHECK (length(address) <= 1000);
ALTER TABLE public.afh_profiles
  ADD CONSTRAINT afh_profiles_phone_max CHECK (length(phone) <= 50);
ALTER TABLE public.afh_profiles
  ADD CONSTRAINT afh_profiles_license_number_max CHECK (length(license_number) <= 100);
