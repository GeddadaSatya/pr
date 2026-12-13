import { NextResponse } from 'next/server';
import { requireApiUser } from '@/utils/supabase/api-auth';
import { ExpenseItem } from '@/lib/types';
import { toLocalIsoDate } from '@/lib/date-utils';

export async function GET(request: Request) {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category');
  const search = searchParams.get('search');

  let query = supabase
    .from('expenses')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (category && category !== 'all') {
    query = query.ilike('category', `%${category}%`);
  }
  if (search) {
    query = query.ilike('title', `%${search}%`);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  const mapped: ExpenseItem[] = (data || []).map((d: Record<string, string | number | null>) => ({
    id: String(d.id),
    title: String(d.title || ''),
    subtitle: d.subtitle ? String(d.subtitle) : undefined,
    category: String(d.category || ''),
    categoryColor: String(d.category_color || '#d4af37'),
    paidWith: String(d.paid_with || ''),
    amount: parseFloat(String(d.amount ?? 0)) || 0,
    receiptUrl: d.receipt_url ? String(d.receipt_url) : undefined,
    tag: d.tag ? String(d.tag) : undefined,
    statusBadge: d.status_badge ? String(d.status_badge) : undefined,
    icon: d.icon ? String(d.icon) : undefined,
    dateTime: String(d.date_time || ''),
    dateKey: d.date_key ? String(d.date_key) : undefined,
  }));

  return NextResponse.json({ success: true, count: mapped.length, data: mapped });
}

export async function POST(request: Request) {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const body = await request.json();
    if (!body.title || typeof body.amount !== 'number' || body.amount <= 0) {
      return NextResponse.json({ success: false, error: 'Invalid expense payload' }, { status: 400 });
    }

    const today = new Date();
    const { data, error } = await supabase
      .from('expenses')
      .insert({
        user_id: user.id,
        title: body.title,
        subtitle: body.subtitle || 'Executive expense record',
        category: body.category || 'Miscellaneous',
        category_color: body.categoryColor || '#d4af37',
        paid_with: body.paidWith || 'Bank Transfer',
        amount: body.amount,
        receipt_url: body.receiptUrl || null,
        tag: body.tag || `#${(body.category || 'General').split(' ')[0]}`,
        status_badge: body.statusBadge || 'Verified Receipt',
        icon: body.icon || 'receipt_long',
        date_time: body.dateTime || 'Today, Just now',
        date_key: body.dateKey || toLocalIsoDate(today),
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create expense';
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

  const { error } = await supabase.from('expenses').delete().eq('id', id).eq('user_id', user.id);
  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: 'Expense deleted successfully' });
}
