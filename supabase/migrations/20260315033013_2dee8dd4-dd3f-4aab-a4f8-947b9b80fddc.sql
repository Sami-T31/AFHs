
-- Create timestamp update function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- AFH Profiles table
CREATE TABLE public.afh_profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  description TEXT DEFAULT '',
  address TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  license_number TEXT DEFAULT '',
  monthly_rate NUMERIC DEFAULT 0,
  beds_total INTEGER NOT NULL DEFAULT 6,
  beds_available INTEGER NOT NULL DEFAULT 0,
  beds_ready_today INTEGER NOT NULL DEFAULT 0,
  services TEXT[] DEFAULT '{}',
  verified BOOLEAN NOT NULL DEFAULT false,
  rating NUMERIC DEFAULT 0,
  review_count INTEGER DEFAULT 0,
  latitude NUMERIC,
  longitude NUMERIC,
  subscription_tier TEXT DEFAULT 'standard',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.afh_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "AFH profiles viewable by everyone"
  ON public.afh_profiles FOR SELECT USING (true);

CREATE POLICY "Users can insert their own AFH profile"
  ON public.afh_profiles FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own AFH profile"
  ON public.afh_profiles FOR UPDATE USING (auth.uid() = user_id);

CREATE TRIGGER update_afh_profiles_updated_at
  BEFORE UPDATE ON public.afh_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- AFH Photos table
CREATE TABLE public.afh_photos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES public.afh_profiles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  caption TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.afh_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "AFH photos viewable by everyone"
  ON public.afh_photos FOR SELECT USING (true);

CREATE POLICY "Users can insert their own AFH photos"
  ON public.afh_photos FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own AFH photos"
  ON public.afh_photos FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own AFH photos"
  ON public.afh_photos FOR DELETE USING (auth.uid() = user_id);

-- Storage bucket for AFH photos
INSERT INTO storage.buckets (id, name, public) VALUES ('afh-photos', 'afh-photos', true);

CREATE POLICY "AFH photos publicly accessible"
  ON storage.objects FOR SELECT USING (bucket_id = 'afh-photos');

CREATE POLICY "Users can upload AFH photos"
  ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'afh-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can update their AFH photos"
  ON storage.objects FOR UPDATE USING (bucket_id = 'afh-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their AFH photos"
  ON storage.objects FOR DELETE USING (bucket_id = 'afh-photos' AND auth.uid()::text = (storage.foldername(name))[1]);
