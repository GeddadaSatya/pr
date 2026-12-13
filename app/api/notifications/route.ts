import { NextResponse } from 'next/server';
import { requireApiUser } from '@/utils/supabase/api-auth';
import { NotificationItem } from '@/lib/types';

export async function GET() {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  const mapped: NotificationItem[] = (data || []).map((d: Record<string, string | boolean | null>) => ({
    id: String(d.id),
    title: String(d.title || ''),
    description: d.description ? String(d.description) : '',
    type: (d.type as NotificationItem['type']) || 'due_alert',
    severity: (d.severity as NotificationItem['severity']) || 'info',
    timestamp: d.timestamp_label ? String(d.timestamp_label) : 'Just now',
    read: !!d.is_read,
    actionTab: d.action_tab ? String(d.action_tab) : undefined,
  }));

  return NextResponse.json({ success: true, count: mapped.length, data: mapped });
}

export async function PUT(request: Request) {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const body = await request.json();
    const { id, action } = body;

    if (action === 'mark_all_read') {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id);
      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true, message: 'All notifications marked as read' });
    }

    if (id) {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true, message: `Notification ${id} marked as read` });
    }

    return NextResponse.json({ success: false, error: 'Invalid parameters' }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update notification';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
