-- CP11: storage policy hardening for AFH photos + optional AVS file planning notes

-- AFH photos bucket is private; access via signed URLs only.
INSERT INTO storage.buckets (id, name, public)
VALUES ('afh-photos', 'afh-photos', false)
ON CONFLICT (id) DO UPDATE
SET name = EXCLUDED.name,
    public = false;

CREATE OR REPLACE FUNCTION public.afh_photo_object_belongs_to_current_user(object_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public, storage
AS $$
  SELECT auth.uid() IS NOT NULL
    AND COALESCE((storage.foldername(object_name))[1], '') = auth.uid()::text;
$$;

COMMENT ON FUNCTION public.afh_photo_object_belongs_to_current_user(text)
  IS 'Returns true when a storage object path is scoped to the current auth user folder (<auth.uid()>/...).';

COMMENT ON COLUMN public.afh_photos.storage_path
  IS 'Storage object path convention: non-admin writes must be scoped under <auth.uid()>/... in bucket afh-photos.';

-- Replace legacy permissive storage policies with explicit least-privilege actor checks.
DROP POLICY IF EXISTS "AFH photos publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload AFH photos" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their AFH photos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their AFH photos" ON storage.objects;
DROP POLICY IF EXISTS "Public read for afh-photos objects" ON storage.objects;
DROP POLICY IF EXISTS "AFH owners/admin can upload own afh-photos objects" ON storage.objects;
DROP POLICY IF EXISTS "AFH owners/admin can update own afh-photos objects" ON storage.objects;
DROP POLICY IF EXISTS "AFH owners/admin can delete own afh-photos objects" ON storage.objects;

CREATE POLICY "Authenticated users can read afh-photos objects"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'afh-photos' AND auth.uid() IS NOT NULL);

CREATE POLICY "AFH owners/admin can upload own afh-photos objects"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'afh-photos'
    AND (
      public.is_current_user_admin()
      OR (
        public.current_user_has_role('afh_owner'::public.app_role)
        AND public.afh_photo_object_belongs_to_current_user(name)
      )
    )
  );

CREATE POLICY "AFH owners/admin can update own afh-photos objects"
  ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'afh-photos'
    AND (
      public.is_current_user_admin()
      OR (
        public.current_user_has_role('afh_owner'::public.app_role)
        AND public.afh_photo_object_belongs_to_current_user(name)
      )
    )
  )
  WITH CHECK (
    bucket_id = 'afh-photos'
    AND (
      public.is_current_user_admin()
      OR (
        public.current_user_has_role('afh_owner'::public.app_role)
        AND public.afh_photo_object_belongs_to_current_user(name)
      )
    )
  );

CREATE POLICY "AFH owners/admin can delete own afh-photos objects"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'afh-photos'
    AND (
      public.is_current_user_admin()
      OR (
        public.current_user_has_role('afh_owner'::public.app_role)
        AND public.afh_photo_object_belongs_to_current_user(name)
      )
    )
  );

-- Tighten AFH photo metadata table policies to mirror storage-object ownership boundaries.
DROP POLICY IF EXISTS "Users can insert their own AFH photos" ON public.afh_photos;
DROP POLICY IF EXISTS "Users can update their own AFH photos" ON public.afh_photos;
DROP POLICY IF EXISTS "Users can delete their own AFH photos" ON public.afh_photos;
DROP POLICY IF EXISTS "AFH owners/admin can insert own AFH photos metadata" ON public.afh_photos;
DROP POLICY IF EXISTS "AFH owners/admin can update own AFH photos metadata" ON public.afh_photos;
DROP POLICY IF EXISTS "AFH owners/admin can delete own AFH photos metadata" ON public.afh_photos;

CREATE POLICY "AFH owners/admin can insert own AFH photos metadata"
  ON public.afh_photos
  FOR INSERT
  WITH CHECK (
    public.is_current_user_admin()
    OR (
      public.current_user_has_role('afh_owner'::public.app_role)
      AND auth.uid() = user_id
      AND public.afh_photo_object_belongs_to_current_user(storage_path)
      AND EXISTS (
        SELECT 1
        FROM public.afh_profiles ap
        WHERE ap.id = afh_photos.profile_id
          AND ap.user_id = auth.uid()
      )
    )
  );

CREATE POLICY "AFH owners/admin can update own AFH photos metadata"
  ON public.afh_photos
  FOR UPDATE
  USING (
    public.is_current_user_admin()
    OR (
      public.current_user_has_role('afh_owner'::public.app_role)
      AND auth.uid() = user_id
      AND public.afh_photo_object_belongs_to_current_user(storage_path)
      AND EXISTS (
        SELECT 1
        FROM public.afh_profiles ap
        WHERE ap.id = afh_photos.profile_id
          AND ap.user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    public.is_current_user_admin()
    OR (
      public.current_user_has_role('afh_owner'::public.app_role)
      AND auth.uid() = user_id
      AND public.afh_photo_object_belongs_to_current_user(storage_path)
      AND EXISTS (
        SELECT 1
        FROM public.afh_profiles ap
        WHERE ap.id = afh_photos.profile_id
          AND ap.user_id = auth.uid()
      )
    )
  );

CREATE POLICY "AFH owners/admin can delete own AFH photos metadata"
  ON public.afh_photos
  FOR DELETE
  USING (
    public.is_current_user_admin()
    OR (
      public.current_user_has_role('afh_owner'::public.app_role)
      AND auth.uid() = user_id
      AND public.afh_photo_object_belongs_to_current_user(storage_path)
      AND EXISTS (
        SELECT 1
        FROM public.afh_profiles ap
        WHERE ap.id = afh_photos.profile_id
          AND ap.user_id = auth.uid()
      )
    )
  );

-- Optional AVS PDF bucket design (planning only, not activated in CP11):
-- 1) Future private bucket id: avs-documents (public = false).
-- 2) Object path convention: <hospital_user_id>/<avs_form_id>/<timestamp>-<slug>.pdf.
-- 3) Access model: signed URLs only; read allowed to sender hospital, receiving AFH, and admin.
-- 4) Write model: hospital sender/admin only; no client-side direct public URL exposure.
-- 5) Add a metadata table (e.g. avs_documents) before rollout to map objects to avs_forms.
