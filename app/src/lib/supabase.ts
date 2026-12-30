import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Publishable key: safe to ship in the app. Row-level security in the database
// decides what it can read or write. Secret keys never go in this repo.
const SUPABASE_URL = 'https://kphqpwcvfrqyctkfrsjv.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_70r-iJw7AvxEvelIbsSm-w_xZyQI17B';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: AsyncStorage,       // keeps customers signed in between app launches
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});

export type WindowStatus = { window_id: string; label: string; slots_left: number; status: string };

/** Live spots per delivery window for a date (YYYY-MM-DD), using the database's own rules. */
export async function windowAvailability(date: string): Promise<WindowStatus[]> {
  const { data, error } = await supabase.rpc('window_availability', { p_date: date });
  if (error) throw error;
  return (data ?? []) as WindowStatus[];
}

export async function joinZipWaitlist(zip: string) {
  const { error } = await supabase.from('zip_waitlist').insert({ zip });
  if (error) throw error;
}
