-- Add RLS policies for loan_advances, loan_repayments, loan_documents, and profiles INSERT

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Users insert own profile'
  ) THEN
    CREATE POLICY "Users insert own profile"
      ON public.profiles FOR INSERT
      WITH CHECK (auth.uid() = id);
  END IF;

  -- loan_advances (owned via parent borrowers.user_id)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'loan_advances' AND policyname = 'Users manage own loan_advances'
  ) THEN
    CREATE POLICY "Users manage own loan_advances"
      ON public.loan_advances FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM public.borrowers b
          WHERE b.id = loan_advances.borrower_id
            AND (b.user_id = auth.uid() OR b.user_id IS NULL)
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.borrowers b
          WHERE b.id = loan_advances.borrower_id
            AND (b.user_id = auth.uid() OR b.user_id IS NULL)
        )
      );
  END IF;

  -- loan_repayments (owned via parent borrowers.user_id)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'loan_repayments' AND policyname = 'Users manage own loan_repayments'
  ) THEN
    CREATE POLICY "Users manage own loan_repayments"
      ON public.loan_repayments FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM public.borrowers b
          WHERE b.id = loan_repayments.borrower_id
            AND (b.user_id = auth.uid() OR b.user_id IS NULL)
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.borrowers b
          WHERE b.id = loan_repayments.borrower_id
            AND (b.user_id = auth.uid() OR b.user_id IS NULL)
        )
      );
  END IF;

  -- loan_documents (owned via parent borrowers.user_id)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'loan_documents' AND policyname = 'Users manage own loan_documents'
  ) THEN
    CREATE POLICY "Users manage own loan_documents"
      ON public.loan_documents FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM public.borrowers b
          WHERE b.id = loan_documents.borrower_id
            AND (b.user_id = auth.uid() OR b.user_id IS NULL)
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.borrowers b
          WHERE b.id = loan_documents.borrower_id
            AND (b.user_id = auth.uid() OR b.user_id IS NULL)
        )
      );
  END IF;
END $$;
