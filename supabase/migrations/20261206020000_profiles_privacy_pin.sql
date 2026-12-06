-- Add privacy_pin column to public.profiles for cross-device Privacy PIN sync
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS privacy_pin TEXT;
