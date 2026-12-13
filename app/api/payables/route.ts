import { NextResponse } from 'next/server';
import { requireApiUser } from '@/utils/supabase/api-auth';
import { PayableItem } from '@/lib/types';
import { formatLocalShortDate, getOffsetLocalDate } from '@/lib/date-utils';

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

  const mapped: PayableItem[] = (data || []).map((d: Record<string, string | number | null>) => ({
    id: String(d.id),
    creditorName: String(d.creditor_name || ''),
    invoiceNote: d.invoice_note ? String(d.invoice_note) : '',
    amount: parseFloat(String(d.amount ?? 0)) || 0,
    dueDate: String(d.due_date || ''),
    urgencyBadge: d.urgency_badge ? String(d.urgency_badge) : undefined,
    category: d.category ? String(d.category) : undefined,
    beneficiarySub: d.beneficiary_sub ? String(d.beneficiary_sub) : undefined,
    fullDueDate: d.full_due_date ? String(d.full_due_date) : undefined,
    dueDateUrgency: d.due_date_urgency ? String(d.due_date_urgency) : undefined,
    disbursementRoute: d.disbursement_route ? String(d.disbursement_route) : undefined,
    statusLabel: d.status_label ? String(d.status_label) : undefined,
    actionLabel: d.action_label ? String(d.action_label) : undefined,
    status: (d.status as PayableItem['status']) || 'pending',
    settledAt: d.settled_at ? String(d.settled_at) : undefined,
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

    const defaultDue = getOffsetLocalDate(7);
    const { data, error } = await supabase
      .from('payables')
      .insert({
        user_id: user.id,
        creditor_name: body.creditorName,
        invoice_note: body.invoiceNote || 'Vendor commitment',
        amount: body.amount,
        due_date: body.dueDate || formatLocalShortDate(defaultDue, false),
        full_due_date: body.fullDueDate || formatLocalShortDate(defaultDue, true),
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
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create payable';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const body = await request.json();
    if (!body.id) {
      return NextResponse.json({ success: false, error: 'Payable ID is required' }, { status: 400 });
    }
    const payload: Record<string, unknown> = {};
    if (body.status !== undefined) payload.status = body.status;
    if (body.statusLabel !== undefined) payload.status_label = body.statusLabel;
    if (body.dueDate !== undefined) payload.due_date = body.dueDate;
    if (body.fullDueDate !== undefined) payload.full_due_date = body.fullDueDate;
    if (body.settledAt !== undefined) payload.settled_at = body.settledAt;

    const { data, error } = await supabase
      .from('payables')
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
    const message = err instanceof Error ? err.message : 'Failed to update payable';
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

  const { error } = await supabase.from('payables').delete().eq('id', id).eq('user_id', user.id);
  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: 'Payable deleted successfully' });
}
