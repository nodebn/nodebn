import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { buildPaidWhatsAppUrl, checkPocketPayment, markOrderPaid } from '@/lib/pocket';

/**
 * Where Pocket sends the customer back after paying, declining or cancelling.
 * The `status` query value is only a hint: payment is confirmed with Pocket.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const orderId = searchParams.get('orderId');
  const status = searchParams.get('status');
  const home = new URL('/', request.url);

  if (!orderId) {
    return NextResponse.redirect(home);
  }

  const supabase = createServerSupabaseClient();

  const { data: order } = await supabase
    .from('orders')
    .select('id, status')
    .eq('id', orderId)
    .single();

  if (!order) {
    return NextResponse.redirect(home);
  }

  // Always ask Pocket, whatever the query string says.
  const pocket = await checkPocketPayment(order.id);

  if (pocket.paid) {
    await markOrderPaid(supabase, order.id, pocket.amountCents);
    const whatsappUrl = await buildPaidWhatsAppUrl(supabase, order.id);
    return NextResponse.redirect(whatsappUrl ?? home);
  }

  if ((status === 'decline' || status === 'cancel') && order.status === 'pending') {
    // Only an unpaid, pending order can be cancelled from here.
    await supabase
      .from('orders')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', order.id)
      .eq('status', 'pending');
  }

  return NextResponse.redirect(home);
}
