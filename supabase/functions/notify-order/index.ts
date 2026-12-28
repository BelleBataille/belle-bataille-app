// Sends the customer an email when their order reaches a milestone:
//   new       → "Your Message is in" (confirmation)
//   arranged  → "Here's your mini" (studio photo)
//   delivered → "Delivered" (drop-off photo if there is one)
// Called by a database trigger whenever an order's status changes.
// Safe to call repeatedly: it only sends when the order is really at that status,
// and each email goes out once (tracked in orders.emails_sent).
import { cors, db, json } from '../_shared/util.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const FROM = 'Belle Bataille <orders@bellebataille.com>';
const REPLY_TO = 'jen@bellebataille.com';
const FLOWERS: Record<string, string> = { roses: 'Roses', orchids: 'Orchids', lily: 'Calla Lily', paradise: 'Bird of Paradise' };
const WINDOWS: Record<string, string> = { a: '10 am – 2 pm', b: '2 – 6 pm', c: '6 – 9 pm' };

type Order = {
  id: number; code: string; status: string; guest_email: string | null; sender_name: string | null;
  message: string; signed_as: string | null; flower_id: string; recipient_name: string; street: string;
  unit: string | null; zip: string; delivery_date: string; window_id: string; total_cents: number;
  arrangement_photo_path: string | null; delivery_photo_path: string | null; emails_sent: string[];
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const usd = (c: number) => `$${(c / 100).toFixed(c % 100 ? 2 : 0)}`;
const day = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

async function signedPhoto(path: string | null): Promise<string | null> {
  if (!path) return null;
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/sign/order-photos/${path}`, {
    method: 'POST',
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn: 60 * 60 * 24 * 30 }),
  });
  if (!res.ok) return null;
  const { signedURL } = await res.json();
  return signedURL ? `${SUPABASE_URL}/storage/v1${signedURL}` : null;
}

function layout(title: string, intro: string, o: Order, photo: string | null, footer: string) {
  const img = photo
    ? `<tr><td style="padding-top:20px"><img src="${photo}" width="520" height="520" alt="Your ${esc(FLOWERS[o.flower_id] ?? 'mini')}" border="0" style="display:block;width:100%;max-width:520px;height:auto;border-radius:12px"></td></tr>`
    : '';
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#FDF7E9">
<table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FDF7E9" style="background-color:#FDF7E9"><tr><td align="center" style="padding-top:32px;padding-bottom:32px;padding-left:16px;padding-right:16px">
<table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
<tr><td style="font-family:Georgia,serif;font-size:13px;letter-spacing:4px;color:#151413;text-transform:uppercase">Belle Bataille</td></tr>
<tr><td style="padding-top:18px;font-family:Georgia,serif;font-style:italic;font-size:36px;line-height:40px;color:#151413">${title}</td></tr>
<tr><td style="padding-top:12px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:23px;color:#5E584F">${intro}</td></tr>
${img}
<tr><td style="padding-top:22px">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="background-color:#FFFFFF;border:1px solid #ECE6D8">
  <tr><td style="padding-top:20px;padding-bottom:20px;padding-left:22px;padding-right:22px;font-family:'Courier New',Courier,monospace;font-size:15px;line-height:23px;color:#1E1C1A">${esc(o.message)}<br><span style="font-size:12px;color:#4A4640">— ${esc(o.signed_as ?? 'Anonymous')}</span></td></tr>
  </table>
</td></tr>
<tr><td style="padding-top:20px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:21px;color:#151413">
  <b>${esc(o.code)}</b> · ${esc(FLOWERS[o.flower_id] ?? o.flower_id)} mini · ${usd(o.total_cents)}<br>
  To ${esc(o.recipient_name)}, ${esc(o.street)}${o.unit ? ', ' + esc(o.unit) : ''}, ${esc(o.zip)}<br>
  ${day(o.delivery_date)}, ${WINDOWS[o.window_id] ?? ''}
</td></tr>
<tr><td style="padding-top:20px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:19px;color:#6B655C">${footer}</td></tr>
<tr><td style="padding-top:26px;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:17px;color:#8A8377">Belle Bataille LLC · Fort Lauderdale, FL · Questions? Just reply to this email.</td></tr>
</table></td></tr></table></body></html>`;
}

async function build(o: Order, event: string) {
  const name = o.sender_name ? esc(o.sender_name.split(' ')[0]) : 'there';
  if (event === 'new') {
    return {
      subject: `Your Message is in · ${o.code}`,
      html: layout('Sent. Well, almost.', `Hi ${name}, your words are headed to print. We'll send you a photo of your mini before it leaves the studio.`, o, null,
        'Free to cancel or edit until we print your card: just reply to this email. Damaged on arrival? Send a photo within 24 hours for a replacement or refund.'),
    };
  }
  if (event === 'arranged') {
    return {
      subject: `Here's your mini · ${o.code}`,
      html: layout('Fresh from the studio.', `Hi ${name}, this is the exact mini going to ${esc(o.recipient_name)}, card tucked inside. It heads out in your delivery window.`, o,
        await signedPhoto(o.arrangement_photo_path), 'If no one is home, we leave it with the front desk or at a shaded door and send you a photo.'),
    };
  }
  return {
    subject: `Delivered · ${o.code}`,
    html: layout('Delivered.', `Hi ${name}, your Message reached ${esc(o.recipient_name)}.`, o,
      await signedPhoto(o.delivery_photo_path), 'Something not right? Send a photo within 24 hours and we will make it right.'),
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const { order_id, event } = await req.json();
    if (!Number.isInteger(order_id) || !['new', 'arranged', 'delivered'].includes(event)) return json({ error: 'Bad request' }, 400);

    const [o] = (await db(`orders?id=eq.${order_id}&select=*`)) as Order[];
    if (!o) return json({ error: 'Order not found' }, 404);
    if (o.status !== event) return json({ skipped: 'status changed' });
    if ((o.emails_sent ?? []).includes(event)) return json({ skipped: 'already sent' });
    if (!o.guest_email) return json({ skipped: 'no email' });

    const key = Deno.env.get('RESEND_API_KEY');
    if (!key) return json({ error: 'RESEND_API_KEY is not set' }, 500);

    const { subject, html } = await build(o, event);
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': `${o.code}-${event}` },
      body: JSON.stringify({ from: FROM, to: [o.guest_email], reply_to: REPLY_TO, subject, html }),
    });
    const out = await res.json();
    if (!res.ok) { console.error(out); return json({ error: out?.message ?? 'Email failed' }, 502); }

    await db(`orders?id=eq.${o.id}`, { method: 'PATCH', body: JSON.stringify({ emails_sent: [...(o.emails_sent ?? []), event] }) });
    return json({ sent: event, id: out.id });
  } catch (e) {
    console.error(e);
    return json({ error: 'Could not send the email.' }, 500);
  }
});
