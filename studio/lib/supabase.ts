'use client';
import { createClient } from '@supabase/supabase-js';

// Publishable key: safe in the browser. Row-level security decides what each
// signed-in person can see; only staff (associate/admin) see orders.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://kphqpwcvfrqyctkfrsjv.supabase.co';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_70r-iJw7AvxEvelIbsSm-w_xZyQI17B';

export const supabase = createClient(URL, KEY);

export type Status =
  | 'pending_payment' | 'held' | 'new' | 'card_printed' | 'arranged'
  | 'out_for_delivery' | 'delivered' | 'retry' | 'undeliverable' | 'cancelled' | 'refunded';

export type Order = {
  id: number;
  code: string;
  status: Status;
  message: string;
  signed_as: string | null;
  sender_name: string | null;
  guest_email: string | null;
  flower_id: string;
  recipient_name: string;
  street: string;
  unit: string | null;
  zip: string;
  recipient_phone: string | null;
  delivery_notes: string | null;
  delivery_date: string;
  window_id: string;
  total_cents: number;
  tip_cents: number;
  held_reason: string | null;
  delivered_by: 'driver' | 'courier' | null;
  arrangement_photo_path: string | null;
  delivery_photo_path: string | null;
  created_at: string;
};

export type Settings = {
  accepting_orders: boolean;
  courier_enabled: boolean;
  daily_cap: number;
  same_day_cutoff: string;
  delivery_zips: string[];
};

export type Window = { id: string; label: string; cap: number; sort: number };

export type InventoryItem = {
  id: string; name: string; kind: 'flower' | 'supply'; unit: string;
  on_hand: number; per_order: number; reorder_at: number; restock_batch: number; flower_id: string | null;
};

export const FLOWER_NAMES: Record<string, string> = {
  roses: 'Roses', orchids: 'Orchids', lily: 'Calla Lily', paradise: 'Bird of Paradise',
};

export function todayET(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
}

export const usd = (c: number) => `$${(c / 100).toFixed(c % 100 ? 2 : 0)}`;
