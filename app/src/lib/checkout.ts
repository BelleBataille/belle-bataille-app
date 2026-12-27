import { supabase } from './supabase';

// Stripe publishable key (test mode). Safe to ship in the app; the secret key
// lives only in Supabase Edge Function secrets.
export const STRIPE_PUBLISHABLE_KEY = 'pk_test_51UrKAyJdqIJwSpZ9BC6yDdwU6DDnb5dJjoE3EdKqqvEbgllgvnahc4ZWqdGWWCeXBlIumzIaYqikuM6I2a9QQSpb00euB5XUi7';

export type CheckoutInput = {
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
  delivery_date: string;
  window_id: string;
  tip_cents: number;
};

async function call<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) {
    // Edge function errors carry a JSON body with a friendly message
    let msg = 'Something went wrong. Please try again.';
    try {
      const ctx = (error as { context?: Response }).context;
      const j = ctx ? await ctx.json() : null;
      if (j?.error) msg = j.error;
    } catch { /* keep default */ }
    throw new Error(msg);
  }
  return data as T;
}

export const startCheckout = (input: CheckoutInput) =>
  call<{ order_id: number; order_code: string; total_cents: number; client_secret: string }>('create-payment', input);

export const confirmOrder = (order_id: number) =>
  call<{ order_code: string; status: 'new' | 'held' | string }>('confirm-order', { order_id });
