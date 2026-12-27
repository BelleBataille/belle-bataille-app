// Called by the app after Stripe's payment sheet finishes.
// Stripe is the source of truth: the order only moves on if the payment succeeded.
import { cors, db, flagReason, json, stripe } from '../_shared/util.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const { order_id } = await req.json();
    if (!Number.isInteger(order_id)) return json({ error: 'Missing order' }, 400);

    const [order] = await db(`orders?id=eq.${order_id}&select=id,code,status,message,stripe_payment_intent_id`);
    if (!order?.stripe_payment_intent_id) return json({ error: 'Order not found' }, 404);
    if (order.status !== 'pending_payment') return json({ order_code: order.code, status: order.status });

    const pi = await stripe(`payment_intents/${order.stripe_payment_intent_id}`, undefined, 'GET');
    if (pi.status !== 'succeeded') return json({ error: 'Payment not completed', stripe_status: pi.status }, 402);

    const reason = flagReason(order.message);
    const status = reason ? 'held' : 'new';
    await db(`orders?id=eq.${order.id}`, { method: 'PATCH', body: JSON.stringify({ status, held_reason: reason }) });
    return json({ order_code: order.code, status });
  } catch (e) {
    console.error(e);
    return json({ error: 'Could not confirm the order.' }, 500);
  }
});
