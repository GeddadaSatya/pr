-- SEC-01 & SEC-06 Hardening:
-- 1. Remove permissive `OR user_id IS NULL` fallback from all RLS policies.
-- 2. Enforce strict `auth.uid() = user_id` ownership on every table and child table.
-- 3. Restrict `receipts` Storage bucket objects strictly to the authenticated user's folder (`<uid>/...`).

-- Expenses
DROP POLICY IF EXISTS "Users can manage own expenses" ON public.expenses;
DROP POLICY IF EXISTS "Users manage own expenses" ON public.expenses;
CREATE POLICY "Users manage own expenses"
  ON public.expenses
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Payables
DROP POLICY IF EXISTS "Users can manage own payables" ON public.payables;
DROP POLICY IF EXISTS "Users manage own payables" ON public.payables;
CREATE POLICY "Users manage own payables"
  ON public.payables
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Borrowers
DROP POLICY IF EXISTS "Users can manage own borrowers" ON public.borrowers;
DROP POLICY IF EXISTS "Users manage own borrowers" ON public.borrowers;
CREATE POLICY "Users manage own borrowers"
  ON public.borrowers
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Loan Advances (scoped via parent borrower ownership)
DROP POLICY IF EXISTS "Users can manage own loan_advances" ON public.loan_advances;
DROP POLICY IF EXISTS "Users manage own loan_advances" ON public.loan_advances;
CREATE POLICY "Users manage own loan_advances"
  ON public.loan_advances
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.borrowers b
      WHERE b.id = loan_advances.borrower_id AND b.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.borrowers b
      WHERE b.id = loan_advances.borrower_id AND b.user_id = auth.uid()
    )
  );

-- Loan Repayments (scoped via parent borrower ownership)
DROP POLICY IF EXISTS "Users can manage own loan_repayments" ON public.loan_repayments;
DROP POLICY IF EXISTS "Users manage own loan_repayments" ON public.loan_repayments;
CREATE POLICY "Users manage own loan_repayments"
  ON public.loan_repayments
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.borrowers b
      WHERE b.id = loan_repayments.borrower_id AND b.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.borrowers b
      WHERE b.id = loan_repayments.borrower_id AND b.user_id = auth.uid()
    )
  );

-- Loan Documents (scoped via parent borrower ownership)
DROP POLICY IF EXISTS "Users can manage own loan_documents" ON public.loan_documents;
DROP POLICY IF EXISTS "Users manage own loan_documents" ON public.loan_documents;
CREATE POLICY "Users manage own loan_documents"
  ON public.loan_documents
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.borrowers b
      WHERE b.id = loan_documents.borrower_id AND b.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.borrowers b
      WHERE b.id = loan_documents.borrower_id AND b.user_id = auth.uid()
    )
  );

-- Assets
DROP POLICY IF EXISTS "Users can manage own assets" ON public.assets;
DROP POLICY IF EXISTS "Users manage own assets" ON public.assets;
CREATE POLICY "Users manage own assets"
  ON public.assets
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Peer Receivables
DROP POLICY IF EXISTS "Users can manage own peer_receivables" ON public.peer_receivables;
DROP POLICY IF EXISTS "Users manage own peer_receivables" ON public.peer_receivables;
CREATE POLICY "Users manage own peer_receivables"
  ON public.peer_receivables
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Notifications
DROP POLICY IF EXISTS "Users can manage own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users manage own notifications" ON public.notifications;
CREATE POLICY "Users manage own notifications"
  ON public.notifications
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- SEC-06: Tighten Storage RLS on `receipts` bucket to user's own folder (`<uid>/...`)
DROP POLICY IF EXISTS "Users can upload receipts" ON storage.objects;
DROP POLICY IF EXISTS "Users can view receipts" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete receipts" ON storage.objects;
DROP POLICY IF EXISTS "Users manage own receipts folder" ON storage.objects;

CREATE POLICY "Users manage own receipts folder"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (
    bucket_id = 'receipts'
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'receipts'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
