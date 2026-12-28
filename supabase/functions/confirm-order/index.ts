// Moves an order from pending_payment to new (or held) once Stripe says it's paid.
// - The app calls it with { order_id } right after the payment sheet.
// - A scheduled job calls it with { sweep: true } every 5 minutes as a safety net.
// Stripe is the source of truth, so calling this more than once is harmless.
import { cors, db, flagReason, json, stripe } from '../_shared/util.ts';

type Pending = { id: number; code: string; status: string; message: string; stripe_payment_intent_id: string | null };

async function settle(order: Pending) {
  if (order.status !== 'pending_payment' || !order.stripe_payment_intent_id) return { order_code: order.code, status: order.status };
  const pi = await stripe(`payment_intents/${order.stripe_payment_intent_id}`, undefined, 'GET');
  if (pi.status !== 'succeeded') return { order_code: order.code, status: 'pending_payment', stripe_status: pi.status };
  const reason = flagReason(order.message);
  const status = reason ? 'held' : 'new';
  await db(`orders?id=eq.${order.id}&status=eq.pending_payment`, { method: 'PATCH', body: JSON.stringify({ status, held_reason: reason }) });
  return { order_code: order.code, status };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const cols = 'id,code,status,message,stripe_payment_intent_id';

    if (body.sweep === true) {
      const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const pending: Pending[] = await db(`orders?status=eq.pending_payment&stripe_payment_intent_id=not.is.null&created_at=gte.${since}&select=${cols}&limit=50`);
      const results = [];
      for (const o of pending) results.push(await settle(o));
      return json({ checked: pending.length, confirmed: results.filter((r) => r.status !== 'pending_payment').length });
    }

    const { order_id } = body;
    if (!Number.isInteger(order_id)) return json({ error: 'Missing order' }, 400);
    const [order] = await db(`orders?id=eq.${order_id}&select=${cols}`);
    if (!order) return json({ error: 'Order not found' }, 404);
    const r = await settle(order);
    if (r.status === 'pending_payment') return json({ error: 'Payment not completed', ...r }, 402);
    return json(r);
  } catch (e) {
    console.error(e);
    return json({ error: 'Could not confirm the order.' }, 500);
  }
});
