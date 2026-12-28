// Studio staff cancel an order and refund it in full through Stripe.
// Caller must be signed in as studio staff (associate or admin).
import { cors, db, json, stripe } from '../_shared/util.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

async function staffUser(req: Request): Promise<string | null> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  const user = await res.json();
  const [p] = await db(`profiles?id=eq.${user.id}&select=role`);
  return p && (p.role === 'admin' || p.role === 'associate') ? user.id : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const staffId = await staffUser(req);
    if (!staffId) return json({ error: 'Only studio staff can cancel orders.' }, 403);

    const { order_id, reason } = await req.json();
    if (!Number.isInteger(order_id)) return json({ error: 'Missing order' }, 400);
    const [o] = await db(`orders?id=eq.${order_id}&select=id,code,status,stripe_payment_intent_id`);
    if (!o) return json({ error: 'Order not found' }, 404);
    if (['cancelled', 'refunded'].includes(o.status)) return json({ order_code: o.code, status: o.status });
    if (o.status === 'delivered') return json({ error: 'Delivered orders are refunded from Stripe directly.' }, 409);

    let status = 'cancelled';
    if (o.stripe_payment_intent_id) {
      const pi = await stripe(`payment_intents/${o.stripe_payment_intent_id}`, undefined, 'GET');
      if (pi.status === 'succeeded') {
        await stripe('refunds', {
          payment_intent: o.stripe_payment_intent_id,
          reason: 'requested_by_customer',
          'metadata[order_code]': o.code,
        });
        status = 'refunded';
      } else if (['requires_payment_method', 'requires_confirmation', 'requires_action'].includes(pi.status)) {
        await stripe(`payment_intents/${o.stripe_payment_intent_id}/cancel`);
      }
    }

    await db(`orders?id=eq.${o.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, held_reason: `Cancelled by studio${reason ? ': ' + String(reason).slice(0, 180) : ''}` }),
    });
    return json({ order_code: o.code, status });
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : 'Could not cancel the order.' }, 500);
  }
});
