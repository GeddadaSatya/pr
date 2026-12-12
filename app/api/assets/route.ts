import { NextResponse } from 'next/server';
import { requireApiUser } from '@/utils/supabase/api-auth';
import { AssetHolding } from '@/lib/types';

export async function GET() {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { data, error } = await supabase
    .from('assets')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  const mapped: AssetHolding[] = (data || []).map((d: any) => ({
    id: d.id,
    name: d.name,
    category: d.category,
    institution: d.institution,
    valuation: parseFloat(d.valuation) || 0,
    annualYieldRate: parseFloat(d.annual_yield_rate) || 0,
    monthlyYield: parseFloat(d.monthly_yield) || 0,
    liquidityTier: d.liquidity_tier || 'Instant',
    accountRef: d.account_ref || '',
    lastValuationDate: d.last_valuation_date || '',
    notes: d.notes || undefined,
  }));

  return NextResponse.json({ success: true, count: mapped.length, data: mapped });
}

export async function POST(request: Request) {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const body = await request.json();
    if (!body.name || typeof body.valuation !== 'number' || body.valuation <= 0) {
      return NextResponse.json({ success: false, error: 'Invalid asset holding payload' }, { status: 400 });
    }

    const yieldRate = Number(body.annualYieldRate) || 0;
    const monthlyYield = (body.valuation * (yieldRate / 100)) / 12;
    const lastValuationDate = new Date().toISOString().slice(0, 10);
    const accountRef = body.accountRef || `REF-${Math.floor(1000 + Math.random() * 9000)}`;

    const { data, error } = await supabase
      .from('assets')
      .insert({
        user_id: user.id,
        name: body.name,
        category: body.category || 'Liquid Cash & Banking',
        institution: body.institution || 'Sovereign Custody',
        valuation: body.valuation,
        annual_yield_rate: yieldRate,
        monthly_yield: monthlyYield,
        liquidity_tier: body.liquidityTier || 'Instant',
        account_ref: accountRef,
        last_valuation_date: lastValuationDate,
        notes: body.notes || 'Asset holding recorded into Sovereign Vault.',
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

export async function PUT(request: Request) {
  const { supabase, user, unauthorizedResponse } = await requireApiUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const body = await request.json();
    const { id, valuation } = body;
    if (!id || typeof valuation !== 'number' || valuation <= 0) {
      return NextResponse.json({ success: false, error: 'Valid ID and valuation are required' }, { status: 400 });
    }

    const { data: existing } = await supabase
      .from('assets')
      .select('annual_yield_rate')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (!existing) {
      return NextResponse.json({ success: false, error: 'Asset not found' }, { status: 404 });
    }

    const yieldRate = parseFloat(existing.annual_yield_rate) || 0;
    const monthlyYield = (valuation * (yieldRate / 100)) / 12;

    const { data, error } = await supabase
      .from('assets')
      .update({
        valuation,
        monthly_yield: monthlyYield,
        last_valuation_date: new Date().toISOString().slice(0, 10),
      })
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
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

  const { error } = await supabase.from('assets').delete().eq('id', id).eq('user_id', user.id);
  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: 'Asset deleted successfully' });
}
