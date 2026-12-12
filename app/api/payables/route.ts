import { NextResponse } from 'next/server';
import { requireApiUser } from '@/utils/supabase/api-auth';
import { PayableItem } from '@/lib/types';

export async function GET() {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { data, error } = await supabase
    .from('payables')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  const mapped: PayableItem[] = (data || []).map((d: any) => ({
    id: d.id,
    creditorName: d.creditor_name,
    invoiceNote: d.invoice_note,
    amount: parseFloat(d.amount) || 0,
    dueDate: d.due_date,
    urgencyBadge: d.urgency_badge,
    category: d.category,
    beneficiarySub: d.beneficiary_sub,
    fullDueDate: d.full_due_date,
    dueDateUrgency: d.due_date_urgency,
    disbursementRoute: d.disbursement_route,
    statusLabel: d.status_label,
    actionLabel: d.action_label,
    status: d.status,
    settledAt: d.settled_at,
  }));

  return NextResponse.json({ success: true, count: mapped.length, data: mapped });
}

export async function POST(request: Request) {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const body = await request.json();
    if (!body.creditorName || typeof body.amount !== 'number' || body.amount <= 0) {
      return NextResponse.json({ success: false, error: 'Invalid payable payload' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('payables')
      .insert({
        user_id: user.id,
        creditor_name: body.creditorName,
        invoice_note: body.invoiceNote || 'Vendor commitment',
        amount: body.amount,
        due_date: body.dueDate || 'Nov 15',
        full_due_date: body.fullDueDate || 'Nov 15, 2026',
        urgency_badge: body.urgencyBadge || 'Due Soon',
        category: body.category || 'Vendor Liability',
        beneficiary_sub: body.beneficiarySub || 'Accounts Payable',
        disbursement_route: body.disbursementRoute || 'Direct Wire (HDFC)',
        status_label: 'Pending',
        action_label: 'Settle Now',
        status: 'pending',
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
