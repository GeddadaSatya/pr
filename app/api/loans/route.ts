import { NextResponse } from 'next/server';
import { requireApiUser } from '@/utils/supabase/api-auth';
import { BorrowerLoan } from '@/lib/types';
import { formatLocalShortDate, getOffsetLocalIsoDate } from '@/lib/date-utils';

export async function GET() {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { data, error } = await supabase
    .from('borrowers')
    .select('*')
    .eq('user_id', user.id)
    .is('merged_into_borrower_id', null)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  const mapped: BorrowerLoan[] = (data || []).map((d: Record<string, string | number | null>) => ({
    id: String(d.id),
    name: String(d.name || ''),
    initials: String(d.initials || ''),
    avatarBg: d.avatar_bg ? String(d.avatar_bg) : undefined,
    avatarText: d.avatar_text ? String(d.avatar_text) : undefined,
    contactOrNote: String(d.contact_or_note || ''),
    phone: d.phone ? String(d.phone) : undefined,
    address: d.address ? String(d.address) : undefined,
    borrowerId: d.borrower_id ? String(d.borrower_id) : undefined,
    principalAmount: parseFloat(String(d.principal_amount ?? 0)) || 0,
    paymentMode: String(d.payment_mode || ''),
    paymentModeIcon: String(d.payment_mode_icon || 'account_balance'),
    dateGiven: String(d.date_given || ''),
    interestRate: parseFloat(String(d.interest_rate ?? 0)) || 0,
    interestRatePeriod: (d.interest_rate_period as BorrowerLoan['interestRatePeriod']) || 'flat rate',
    payoutFrequency: String(d.payout_frequency || 'Monthly'),
    tenureMonths: Number(d.tenure_months ?? 12),
    termLabel: String(d.term_label || ''),
    nextDueDate: String(d.next_due_date || ''),
    nextDueAmount: parseFloat(String(d.next_due_amount ?? 0)) || 0,
    dueCountdownText: String(d.due_countdown_text || ''),
    dueCountdownType: (d.due_countdown_type as BorrowerLoan['dueCountdownType']) || 'normal',
    receivedAmount: parseFloat(String(d.received_amount ?? 0)) || 0,
    totalReceivable: parseFloat(String(d.total_receivable ?? 0)) || 0,
    progressPercent: Number(d.progress_percent ?? 0),
    status: (d.status as BorrowerLoan['status']) || 'active',
    statusLabel: String(d.status_label || 'Active'),
    contractType: d.contract_type ? String(d.contract_type) : undefined,
  }));

  return NextResponse.json({ success: true, count: mapped.length, data: mapped });
}

export async function POST(request: Request) {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const body = await request.json();
    if (!body.name || typeof body.principalAmount !== 'number' || body.principalAmount <= 0) {
      return NextResponse.json({ success: false, error: 'Invalid borrower loan payload' }, { status: 400 });
    }

    const words = body.name.trim().split(' ');
    const initials =
      words.length > 1 ? `${words[0][0]}${words[1][0]}`.toUpperCase() : words[0].slice(0, 2).toUpperCase();

    const rate =
      body.interestRate !== undefined && body.interestRate !== null && body.interestRate !== ''
        ? Number(body.interestRate)
        : 10.0;
    const tenure =
      body.tenureMonths !== undefined && body.tenureMonths !== null && body.tenureMonths !== ''
        ? parseInt(String(body.tenureMonths), 10)
        : 12;
    if (!Number.isFinite(rate) || rate < 0 || !Number.isFinite(tenure) || tenure < 1) {
      return NextResponse.json({ success: false, error: 'Invalid rate or tenure' }, { status: 400 });
    }
    const interest =
      body.interestRatePeriod === '/ month'
        ? body.principalAmount * (rate / 100) * tenure
        : body.principalAmount * (rate / 100);
    const totalReceivable = body.principalAmount + interest;
    const borrowerCode = `LN-${Math.floor(10000 + Math.random() * 90000)}`;
    const dateGivenStr = body.dateGiven || formatLocalShortDate(new Date(), true);
    const nextDueStr = body.nextDueDate || getOffsetLocalIsoDate(30);

    const { data, error } = await supabase
      .from('borrowers')
      .insert({
        user_id: user.id,
        name: body.name,
        initials,
        contact_or_note: body.contactOrNote || 'Active Promissory Contract',
        phone: body.phone || null,
        address: body.address || null,
        borrower_id: borrowerCode,
        principal_amount: body.principalAmount,
        payment_mode: body.paymentMode || 'Bank / UPI Transfer',
        date_given: dateGivenStr,
        interest_rate: rate,
        interest_rate_period: body.interestRatePeriod || 'flat rate',
        tenure_months: tenure,
        term_label: `${tenure}-Month Term`,
        next_due_date: nextDueStr,
        next_due_amount: Math.round(totalReceivable / tenure),
        total_receivable: totalReceivable,
        outstanding_balance: totalReceivable,
        status: 'active',
        status_label: 'Active & Paying',
        contract_type: body.contractType || 'Promissory Note',
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    // Create initial loan_advances row so GET/detail/merge tables stay consistent with DB schema
    if (data?.id) {
      await supabase.from('loan_advances').insert({
        borrower_id: data.id,
        advance_code: `ADV-${borrowerCode}`,
        agent: body.paymentMode || 'Bank / UPI Transfer',
        issue_date: dateGivenStr,
        issue_amount: body.principalAmount,
        outstanding_total: totalReceivable,
        total: totalReceivable,
      });
    }

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create loan';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const body = await request.json();
    if (!body.id) {
      return NextResponse.json({ success: false, error: 'Borrower ID is required' }, { status: 400 });
    }
    const payload: Record<string, unknown> = {};
    if (body.status !== undefined) payload.status = body.status;
    if (body.statusLabel !== undefined) payload.status_label = body.statusLabel;
    if (body.nextDueDate !== undefined) payload.next_due_date = body.nextDueDate;
    if (body.phone !== undefined) payload.phone = body.phone;
    if (body.address !== undefined) payload.address = body.address;

    const { data, error } = await supabase
      .from('borrowers')
      .update(payload)
      .eq('id', body.id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update loan';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
  }

  const { error } = await supabase.from('borrowers').delete().eq('id', id).eq('user_id', user.id);
  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: 'Borrower deleted successfully' });
}
