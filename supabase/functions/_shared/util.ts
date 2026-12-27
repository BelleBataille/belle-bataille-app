// Shared helpers for Belle Bataille edge functions.
export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

/** Minimal PostgREST client acting as the service role (server only). */
export async function db(path: string, init: RequestInit = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`db ${path}: ${res.status} ${text}`);
  return data;
}

/** Stripe REST call with form encoding (no SDK needed). */
export async function stripe(path: string, params?: Record<string, string>, method = 'POST') {
  const key = Deno.env.get('STRIPE_SECRET_KEY');
  if (!key) throw new Error('STRIPE_SECRET_KEY is not set');
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params ? new URLSearchParams(params).toString() : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message ?? `stripe ${path} ${res.status}`);
  return data;
}

// Very small first-pass screen for card messages. Matches go to "held" for the
// studio to review; nothing is rejected automatically.
const FLAG = [
  /\bkill (you|her|him|them)\b/i, /\bhurt you\b/i, /\bi know where (you|she|he|they) live/i, /\bstab\b/i,
  /\brape\b/i, /\bbomb\b/i, /\bwatching you\b/i, /\bslut\b/i, /\bwhore\b/i,
  /\b\d{3}[-.\s]?\d{2}[-.\s]?\d{4}\b/, // looks like an SSN
];
export function flagReason(message: string): string | null {
  const hit = FLAG.find((r) => r.test(message));
  return hit ? `Matched "${message.match(hit)?.[0]}"` : null;
}
