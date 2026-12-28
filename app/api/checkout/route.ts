import { NextRequest, NextResponse } from 'next/server';
// Admin client with no login cookie, so these queries always run with
// service-role permissions, even when the visitor is logged in.
import { getServerSupabase } from '@/lib/supabase/public';
import { CartLine } from '@/hooks/useCart';
import { priceOrder, PricingError } from '@/lib/pricing';
import { sendPushToUser } from '@/lib/push';
import { buildSellerOrderAlert } from '@/lib/order-alert';
import { getStorePlan } from '@/lib/store-plan';
import { hasOrderAlerts, showsBranding } from '@/lib/plans';
import { checkChoice } from '@/lib/fulfilment';
import { getStoreFulfilment } from '@/lib/store-fulfilment';
import { refreshStorePages } from "@/lib/refresh-store";
import { POCKET_PAYMENT_ID, POCKET_PAY_LABEL, storeHasPocket } from '@/lib/pocket-pay';

// Online payment through Pocket (including Visa/Mastercard) has been retired.
const RETIRED_PAYMENT_METHODS = ['Pocket', 'Visa/Mastercard'];

interface CustomerDetails {
  name: string;
  address: string;
  notes: string;
  whatsapp: string;
  fulfilmentDate?: string;
  fulfilmentTime?: string;
}

interface CheckoutRequest {
  storeId: string;
  cartItems: CartLine[];
  customer: CustomerDetails;
  totalCents: number;
  currency: string;
  whatsappMessage: string;
  selectedPayment?: string;
  bankName?: string;
  serviceId?: string;
  promoCode?: string;
}

/** Removes an order that couldn't be completed (no stock was taken for it). */
async function discardOrder(orderId: string) {
  const supabase = getServerSupabase();
  await supabase.from('order_items').delete().eq('order_id', orderId);
  await supabase.from('orders').delete().eq('id', orderId);
}

export async function POST(request: NextRequest) {
  try {
    const body: CheckoutRequest = await request.json();
  const { storeId, cartItems, customer, whatsappMessage, selectedPayment, serviceId, promoCode } = body;

  console.log('🛒 API Checkout started for store:', storeId);
  console.log('💳 Payment method id:', selectedPayment);

  // Validate input
  if (!cartItems || cartItems.length === 0) {
    return NextResponse.json({ error: 'Cart is empty' }, { status: 400 });
  }
  if (!customer || typeof customer.name !== 'string' || !customer.name.trim()) {
    return NextResponse.json({ error: 'Missing customer details' }, { status: 400 });
  }

  const supabase = getServerSupabase();

  // Work out prices, service fee and promo discount from the database.
  // Prices and totals sent by the browser are ignored.
  const priced = await priceOrder(supabase, {
    storeId,
    cartItems: cartItems.map((i) => ({
      productId: i.productId,
      variant_id: i.variant_id,
      quantity: i.quantity,
    })),
    serviceId,
    promoCode,
  });
  const totalCents = priced.totalCents;
  const currency = priced.currency;

  if (typeof body.totalCents === 'number' && body.totalCents !== totalCents) {
    // The customer saw a different total (stale page or edited request).
    return NextResponse.json(
      { error: 'Prices have changed. Please refresh the page and try again.' },
      { status: 409 },
    );
  }

  // Payment method must belong to this store; its name comes from the database.
  let finalBankName: string | undefined;
  if (selectedPayment === POCKET_PAYMENT_ID) {
    // Online payment: only for stores where NodeBN has switched it on.
    if (!(await storeHasPocket(storeId))) {
      return NextResponse.json({ error: 'Online payment is not available for this store' }, { status: 409 });
    }
    finalBankName = POCKET_PAY_LABEL;
  } else if (selectedPayment) {
    const { data: paymentData } = await supabase
      .from('payments')
      .select('bank_name')
      .eq('id', selectedPayment)
      .eq('store_id', storeId)
      .single();
    if (!paymentData || RETIRED_PAYMENT_METHODS.includes(paymentData.bank_name)) {
      return NextResponse.json({ error: 'Selected payment method is not available' }, { status: 409 });
    }
    finalBankName = paymentData.bank_name;
  }


    // Scheduled products: the date and time must be one the seller offers
    // right now (their own dates and cut-off, if they use them).
    const productIds = Array.from(new Set(cartItems.map((i) => i.productId).filter(Boolean)));
    if (productIds.length) {
      const { data: scheduled } = await supabase
        .from('products')
        .select('id')
        .eq('store_id', storeId)
        .eq('enable_fulfilment_scheduling', true)
        .in('id', productIds);
      if (scheduled?.length) {
        const problem = checkChoice(await getStoreFulfilment(storeId), customer.fulfilmentDate, customer.fulfilmentTime);
        if (problem) return NextResponse.json({ error: problem }, { status: 400 });
      }
    }

    // "Powered by NodeBN" follows the store's plan right now, not the plan the
    // shopper's page had when it was opened (it may be older than an upgrade).
    const { data: storeOwner } = await supabase.from('stores').select('owner_id').eq('id', storeId).maybeSingle();
    const showBranding = showsBranding((await getStorePlan(storeOwner?.owner_id)).plan);
    const baseMessage = (typeof whatsappMessage === 'string' ? whatsappMessage : '').replace(/\s*\*Powered by NodeBN\*\s*$/, '');
    const finalMessage = showBranding ? `${baseMessage}\n\n*Powered by NodeBN*` : baseMessage;

    // Create order using database function that bypasses RLS
    console.log('📝 Creating order via database function...');
    const { data: orderId, error: orderError } = await supabase.rpc('create_order_bypass_rls', {
      p_store_id: storeId,
      p_customer_name: customer.name.trim(),
      p_customer_address: customer.address.trim(),
      p_customer_notes: customer.notes.trim(),
      p_total_cents: totalCents,
      p_currency: currency,
      p_whatsapp_message: finalMessage,
      p_customer_whatsapp: customer.whatsapp,
      p_fulfilment_date: customer.fulfilmentDate,
      p_fulfilment_time: customer.fulfilmentTime,
      p_payment_method: finalBankName,
    });

    let order: { id: string } | undefined;
    if (orderError) {
      console.error('❌ Database function failed:', orderError);
      // Fallback to direct insert if function doesn't exist
      console.log('⚠️ Falling back to direct insert...');
      const { data: directOrder, error: directError } = await supabase
        .from('orders')
          .insert({
            store_id: storeId,
            customer_name: customer.name.trim(),
            customer_address: customer.address.trim(),
            customer_notes: customer.notes.trim(),
            total_cents: totalCents,
            currency,
            whatsapp_message: finalMessage,
            customer_whatsapp: customer.whatsapp,
            fulfilment_date: customer.fulfilmentDate,
            fulfilment_time: customer.fulfilmentTime,
            payment_method: finalBankName,
            status: 'completed',
          })
        .select('id')
        .single();

      if (directError) {
        console.error('❌ Direct insert also failed:', directError);
        return NextResponse.json({ error: 'Failed to create order' }, { status: 500 });
      }

      order = directOrder;
      console.log('✅ Order created via direct insert:', order.id);
    } else {
      order = { id: orderId };
      console.log('✅ Order created via database function:', order.id);
    }

    if (!order) {
      console.error('❌ Order creation failed: no order created');
      return NextResponse.json({ error: 'Failed to create order' }, { status: 500 });
    }

    console.log('✅ Order created:', order?.id);

    // Create order items
    const orderItems = priced.lines.map(item => ({
      order_id: order!.id,
      product_id: item.productId,
      variant_id: item.variant_id,
      variant_name: item.variant_name,
      name: item.name,
      price_cents: item.price_cents,
      quantity: item.quantity,
      currency: item.currency,
    }));

    const { error: itemsError } = await supabase
      .from('order_items')
      .insert(orderItems);

    if (itemsError) {
      console.error('❌ Order items creation failed:', itemsError);
      await discardOrder(order!.id);
      return NextResponse.json({ error: 'Failed to create order items' }, { status: 500 });
    }

    console.log('✅ Order items created');

    console.log('🏭 Deducting stock...');
    // All items in one database step: each row is only reduced if enough is
    // left, so two shoppers can't both buy the last one, and if any item is
    // short nothing is taken. The same function re-takes stock when a seller
    // un-cancels an order (change_order_status), so the order's stock_state
    // ('taken', the default) stays in step.
    const { error: stockError } = await supabase.rpc('take_order_stock', { p_order_id: order!.id });
    if (stockError) {
      await discardOrder(order!.id);
      const short = /Not enough stock for (.+)/.exec(stockError.message)?.[1];
      if (short) {
        return NextResponse.json(
          { error: `Sorry, ${short} just sold out or has fewer left than in your cart. Please update your cart.`, code: 'out_of_stock' },
          { status: 409 },
        );
      }
      console.error('❌ Stock step failed:', stockError);
      return NextResponse.json({ error: 'Could not place the order. Please try again.' }, { status: 500 });
    }
    console.log('✅ Stock taken');

    // Mark order as completed
    const { error: updateError } = await supabase
      .from('orders')
      .update({ status: 'completed', updated_at: new Date().toISOString() })
      .eq('id', order!.id);

    if (updateError) {
      console.error('❌ Order status update failed:', updateError);
      // Don't fail the whole operation for this
    }

    // Send notification to seller
    console.log('📢 Sending notification to seller...');
    try {
      const { data: store } = await supabase
        .from('stores')
        .select('owner_id, name, slug')
        .eq('id', storeId)
        .single();

      // Stock changed: refresh this store's cached pages.
      if (store?.slug) refreshStorePages(store.slug);

      if (store?.owner_id) {
        await supabase.from('notifications').insert({
          user_id: store.owner_id,
          type: 'new_order',
          title: 'New Order Received',
          message: `Order #${order!.id.slice(-8).toUpperCase()} from ${customer.name} for ${(totalCents / 100).toFixed(2)} ${currency}`,
          data: { order_id: order!.id }
        });
        console.log('✅ Notification sent to seller');

        // Phone alert to the seller's own devices (never to shoppers).
        // Paid plans, plus sellers who had alerts before they became paid.
        const ownerPlan = await getStorePlan(store.owner_id);
        const devices = !hasOrderAlerts(ownerPlan.plan, ownerPlan.freeAlerts) ? 0 : await sendPushToUser(store.owner_id, {
          ...buildSellerOrderAlert({
            orderId: order!.id,
            storeName: store.name,
            customerName: customer.name.trim(),
            serviceName: customer.address?.trim(),
            paymentMethod: finalBankName,
            lines: priced.lines,
            totalCents,
            currency,
          }),
          url: '/dashboard?tab=orders',
          tag: `order-${order!.id}`,
        });
        console.log(`🔔 Order alert sent to ${devices} device(s)`);
      }
    } catch (notifError) {
      console.error('⚠️ Notification failed:', notifError);
      // Don't fail checkout for this
    }

    console.log('🎉 Checkout completed successfully');
    return NextResponse.json({
      success: true,
      showBranding,
      orderId: order!.id,
      payOnline: finalBankName === POCKET_PAY_LABEL,
      message: 'Order placed successfully'
    });

  } catch (error) {
    if (error instanceof PricingError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('❌ API Checkout error:', error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : 'Internal server error'
    }, { status: 500 });
  }
}