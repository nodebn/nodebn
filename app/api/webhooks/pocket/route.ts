import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { buildPaidWhatsAppUrl, checkPocketPayment, markOrderPaid } from '@/lib/pocket';

export async function GET(request: NextRequest) {
  return handleWebhook(request);
}

export async function POST(request: NextRequest) {
  return handleWebhook(request);
}

/**
 * Pocket callback / return URL.
 *
 * The data in this request is NOT trusted: anyone can call this URL with
 * "successIndicator" set. We only use it to find the order, then ask Pocket
 * directly whether it was paid before changing anything.
 */
async function handleWebhook(request: NextRequest) {
  try {
    let data: Record<string, unknown> = {};

    if (request.method === 'GET') {
      const url = new URL(request.url);
      data = {
        OrderId: url.searchParams.get('OrderId'),
        order_ref: url.searchParams.get('order_ref'),
      };
    } else {
      data = await request.json().catch(() => ({}));
    }

    const orderRef = (data.order_ref || data.OrderId) as string | null | undefined;
    if (!orderRef || typeof orderRef !== 'string') {
      return NextResponse.json({ error: 'Missing order reference' }, { status: 400 });
    }

    const supabase = createServerSupabaseClient();
    const { data: order } = await supabase
      .from('orders')
      .select('id')
      .eq('pocket_order_ref', orderRef)
      .single();

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const status = await checkPocketPayment(order.id);
    if (status.paid) {
      await markOrderPaid(supabase, order.id, status.amountCents);
    }

    if (request.method === 'GET') {
      const whatsappUrl = await buildPaidWhatsAppUrl(supabase, order.id);
      return NextResponse.redirect(whatsappUrl ?? new URL('/', request.url));
    }

    return NextResponse.json({ success: status.paid });
  } catch (error) {
    console.error('Pocket webhook error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
