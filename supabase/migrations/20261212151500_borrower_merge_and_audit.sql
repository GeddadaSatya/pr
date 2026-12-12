-- Borrower Merge, Unmerge (Option A), and Immutable Merge Audit Trail
-- Adds soft-merge pointer on borrowers, origin tracking on loan_advances, and borrower_merge_audit table.

ALTER TABLE public.borrowers
  ADD COLUMN IF NOT EXISTS merged_into_borrower_id UUID REFERENCES public.borrowers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS merged_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_borrowers_merged_into
  ON public.borrowers(merged_into_borrower_id);

ALTER TABLE public.loan_advances
  ADD COLUMN IF NOT EXISTS origin_borrower_id UUID REFERENCES public.borrowers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_loan_advances_origin_borrower
  ON public.loan_advances(origin_borrower_id);

CREATE TABLE IF NOT EXISTS public.borrower_merge_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('MERGE', 'UNMERGE')),
  primary_borrower_id UUID NOT NULL,
  primary_name TEXT NOT NULL,
  secondary_borrower_id UUID NOT NULL,
  secondary_name TEXT NOT NULL,
  advance_codes TEXT[] NOT NULL DEFAULT '{}',
  amount_moved NUMERIC NOT NULL DEFAULT 0,
  before_balance NUMERIC NOT NULL DEFAULT 0,
  after_balance NUMERIC NOT NULL DEFAULT 0,
  is_active_merge BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_borrower_merge_audit_user_created
  ON public.borrower_merge_audit(user_id, created_at DESC);

ALTER TABLE public.borrower_merge_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own borrower_merge_audit" ON public.borrower_merge_audit;
CREATE POLICY "Users manage own borrower_merge_audit"
  ON public.borrower_merge_audit
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
