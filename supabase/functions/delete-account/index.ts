// Lets a signed-in customer permanently delete their own account (App Store requirement).
// Profile, saved people and addresses are removed; past orders stay for the studio's records
// with the customer link cleared.
import { cors, json } from '../_shared/util.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const who = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` } });
    if (!who.ok) return json({ error: 'Not signed in' }, 401);
    const user = await who.json();
    const del = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${user.id}`, {
      method: 'DELETE',
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
    });
    if (!del.ok) return json({ error: 'Could not delete the account' }, 500);
    return json({ deleted: true });
  } catch (e) {
    console.error(e);
    return json({ error: 'Could not delete the account' }, 500);
  }
});
