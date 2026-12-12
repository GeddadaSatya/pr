import { NextResponse } from 'next/server';
import { requireApiUser } from '@/utils/supabase/api-auth';
import { BorrowerLoan } from '@/lib/types';

export async function GET() {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { data, error } = await supabase
    .from('borrowers')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  const mapped: BorrowerLoan[] = (data || []).map((d: any) => ({
    id: d.id,
    name: d.name,
    initials: d.initials,
    avatarBg: d.avatar_bg,
    avatarText: d.avatar_text,
    contactOrNote: d.contact_or_note,
    phone: d.phone,
    address: d.address,
    borrowerId: d.borrower_id,
    principalAmount: parseFloat(d.principal_amount) || 0,
    paymentMode: d.payment_mode,
    paymentModeIcon: d.payment_mode_icon,
    dateGiven: d.date_given,
    interestRate: parseFloat(d.interest_rate) || 0,
    interestRatePeriod: d.interest_rate_period,
    payoutFrequency: d.payout_frequency,
    tenureMonths: d.tenure_months,
    termLabel: d.term_label,
    nextDueDate: d.next_due_date,
    nextDueAmount: parseFloat(d.next_due_amount) || 0,
    dueCountdownText: d.due_countdown_text,
    dueCountdownType: d.due_countdown_type,
    receivedAmount: parseFloat(d.received_amount) || 0,
    totalReceivable: parseFloat(d.total_receivable) || 0,
    progressPercent: d.progress_percent,
    status: d.status,
    statusLabel: d.status_label,
    contractType: d.contract_type,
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

    const rate = Number(body.interestRate) || 10.0;
    const tenure = Number(body.tenureMonths) || 12;
    const interest =
      body.interestRatePeriod === '/ month'
        ? body.principalAmount * (rate / 100) * tenure
        : body.principalAmount * (rate / 100);
    const totalReceivable = body.principalAmount + interest;

    const { data, error } = await supabase
      .from('borrowers')
      .insert({
        user_id: user.id,
        name: body.name,
        initials,
        contact_or_note: body.contactOrNote || 'Active Promissory Contract',
        phone: body.phone || null,
        address: body.address || null,
        borrower_id: `LN-${Math.floor(10000 + Math.random() * 90000)}`,
        principal_amount: body.principalAmount,
        payment_mode: body.paymentMode || 'Bank / UPI Transfer',
        date_given:
          body.dateGiven ||
          new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
        interest_rate: rate,
        interest_rate_period: body.interestRatePeriod || 'flat rate',
        tenure_months: tenure,
        term_label: `${tenure}-Month Term`,
        next_due_date: body.nextDueDate || 'Next Month',
        next_due_amount: Math.round(totalReceivable / tenure),
        total_receivable: totalReceivable,
        status: 'active',
        status_label: 'Active & Paying',
        contract_type: body.contractType || 'Promissory Note',
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
