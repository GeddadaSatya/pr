-- Harden receipts bucket privacy and profiles UPDATE RLS check
UPDATE storage.buckets
SET public = false
WHERE id = 'receipts';

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
ON public.profiles
FOR UPDATE
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- Audit note: Verify zero NULL user_id rows remain before enforcing SET NOT NULL in production:
-- SELECT COUNT(*) FROM public.expenses WHERE user_id IS NULL;
-- SELECT COUNT(*) FROM public.payables WHERE user_id IS NULL;
-- SELECT COUNT(*) FROM public.borrowers WHERE user_id IS NULL;
-- SELECT COUNT(*) FROM public.assets WHERE user_id IS NULL;
