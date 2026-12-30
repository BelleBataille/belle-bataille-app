// Creates a pending order and a Stripe PaymentIntent for it.
// Prices are computed here from the database, never trusted from the app.
import { cors, db, json, stripe } from '../_shared/util.ts';

type Body = {
  message: string;
  signed: boolean;
  sender_name: string;
  email: string;
  flower_id: string;
  recipient_name: string;
  street: string;
  unit?: string;
  zip: string;
  recipient_phone?: string;
  delivery_notes?: string;
  delivery_date: string; // YYYY-MM-DD
  window_id: string;
  tip_cents: number;
};

const clean = (s: unknown, max: number) => (typeof s === 'string' ? s.trim().slice(0, max) : '');

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

/** The signed-in customer, if the app sent their session token. */
async function currentUser(req: Request): Promise<{ id: string; email: string | null } | null> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token || token.startsWith('sb_')) return null;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  const u = await res.json();
  return u?.id ? { id: u.id, email: u.email ?? null } : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const b = (await req.json()) as Body;
    const user = await currentUser(req);
    const [settings] = await db('settings?id=eq.1&select=*');

    const message = clean(b.message, settings.max_message_length);
    const sender = clean(b.sender_name, 80);
    const email = clean(b.email, 200).toLowerCase();
    const recipient = clean(b.recipient_name, 120);
    const street = clean(b.street, 200);
    const zip = clean(b.zip, 5);
    const tip = Number.isInteger(b.tip_cents) && b.tip_cents >= 0 ? b.tip_cents : 0;

    if (!message) return json({ error: 'Write a message first.' }, 400);
    if (!sender) return json({ error: 'Add your name.' }, 400);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Add a valid email for your receipt.' }, 400);
    if (!b.signed && !user) return json({ error: 'Sign in to send anonymously.' }, 401);
    if (!recipient || street.length < 4) return json({ error: 'Add the recipient and street address.' }, 400);
    if (!settings.tip_options_cents.includes(tip)) return json({ error: 'Pick one of the tip options.' }, 400);

    // Business rules live in the database
    const check = await db('rpc/booking_check', {
      method: 'POST',
      body: JSON.stringify({ p_date: b.delivery_date, p_window: b.window_id, p_zip: zip, p_flower: b.flower_id }),
    });
    if (check !== 'ok') {
      const why: Record<string, string> = {
        paused: 'The studio has paused orders for now.',
        outside_zone: "We don't deliver to that ZIP yet.",
        closed_day: "We're closed that day.",
        past_cutoff: 'Same-day orders close at 5 pm. Pick another day.',
        window_full: 'That window just filled up. Pick another.',
        window_passed: 'That window has passed. Pick a later one.',
        too_far_ahead: 'You can book up to 30 days ahead.',
        date_past: 'That date has passed.',
        flower_unavailable: "That flower isn't available right now.",
      };
      return json({ error: why[check] ?? 'That delivery time is not available.', code: check }, 409);
    }

    // Opted-out recipients never receive a Message (don't reveal why)
    const optedOut = await db('rpc/is_opted_out', {
      method: 'POST',
      body: JSON.stringify({ p_phone: clean(b.recipient_phone, 30) || null, p_street: street, p_zip: zip }),
    });
    if (optedOut === true) return json({ error: "We can't deliver to this recipient." }, 409);

    const [order] = await db('orders', {
      method: 'POST',
      body: JSON.stringify({
        customer_id: user?.id ?? null,
        guest_email: email,
        sender_name: sender,
        message,
        signed_as: b.signed ? sender : null,
        flower_id: b.flower_id,
        recipient_name: recipient,
        street,
        unit: clean(b.unit, 40) || null,
        zip,
        recipient_phone: clean(b.recipient_phone, 30) || null,
        delivery_notes: clean(b.delivery_notes, 300) || null,
        delivery_date: b.delivery_date,
        window_id: b.window_id,
        subtotal_cents: settings.mini_price_cents,
        delivery_cents: settings.delivery_fee_cents,
        tip_cents: tip,
      }),
    });

    const pi = await stripe('payment_intents', {
      amount: String(order.total_cents),
      currency: 'usd',
      'payment_method_types[0]': 'card', // cards (and Apple Pay in the app build)
      receipt_email: email,
      description: `Belle Bataille ${order.code} · ${b.flower_id} mini`,
      'metadata[order_id]': String(order.id),
      'metadata[order_code]': order.code,
    });

    await db(`orders?id=eq.${order.id}`, { method: 'PATCH', body: JSON.stringify({ stripe_payment_intent_id: pi.id }) });

    return json({ order_id: order.id, order_code: order.code, total_cents: order.total_cents, client_secret: pi.client_secret });
  } catch (e) {
    console.error(e);
    return json({ error: 'Something went wrong starting checkout. Please try again.' }, 500);
  }
});
