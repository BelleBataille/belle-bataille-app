'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  FLOWER_NAMES, supabase, todayET, usd,
  type InventoryItem, type Order, type Settings, type Status, type Window,
} from '@/lib/supabase';

type Tab = 'orders' | 'held' | 'inventory';

const COLUMNS: { status: Status; title: string }[] = [
  { status: 'new', title: 'New' },
  { status: 'card_printed', title: 'Card printed' },
  { status: 'arranged', title: 'Arranged + photo sent' },
  { status: 'out_for_delivery', title: 'Out for delivery' },
  { status: 'delivered', title: 'Delivered' },
];
const STATUS_LABEL: Partial<Record<Status, string>> = {
  new: 'New', held: 'Held', card_printed: 'Card printed', arranged: 'Arranged', out_for_delivery: 'Out for delivery',
  delivered: 'Delivered', retry: 'Retry', undeliverable: 'Undeliverable', cancelled: 'Cancelled',
};
const PREV: Partial<Record<Status, Status>> = {
  card_printed: 'new', arranged: 'card_printed', out_for_delivery: 'arranged', retry: 'out_for_delivery', delivered: 'out_for_delivery',
};
const ACTIVE: Status[] = ['held', 'new', 'card_printed', 'arranged', 'out_for_delivery', 'delivered', 'retry'];

export default function Studio() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setRole(null); return; }
    supabase.from('profiles').select('role').eq('id', session.user.id).single()
      .then(({ data }) => setRole(data?.role ?? 'customer'));
  }, [session]);

  if (!ready) return null;
  if (!session) return <Login />;
  if (role === null) return null;
  if (role !== 'admin' && role !== 'associate') {
    return (
      <div className="login">
        <form onSubmit={(e) => { e.preventDefault(); supabase.auth.signOut(); }}>
          <h1>Not on the studio team.</h1>
          <p>{session.user.email} is signed in, but isn&apos;t set up as studio staff. Ask Jen to add you.</p>
          <button className="btn">Sign out</button>
        </form>
      </div>
    );
  }
  return <Dashboard email={session.user.email ?? ''} isAdmin={role === 'admin'} />;
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="login">
      <form onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true); setErr('');
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) setErr(error.message === 'Invalid login credentials' ? 'Email or password is wrong.' : error.message);
        setBusy(false);
      }}>
        <span className="eyebrow">Belle Bataille</span>
        <h1>Studio</h1>
        <input className="field" type="email" placeholder="Email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="field" type="password" placeholder="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {err && <div className="err">{err}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}

function Dashboard({ email, isAdmin }: { email: string; isAdmin: boolean }) {
  const [tab, setTab] = useState<Tab>('orders');
  const [day, setDay] = useState(todayET());
  const [orders, setOrders] = useState<Order[]>([]);
  const [held, setHeld] = useState<Order[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [windows, setWindows] = useState<Window[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [err, setErr] = useState('');
  const [undo, setUndo] = useState<{ label: string; run: () => Promise<void> } | null>(null);

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 15000);
    return () => clearTimeout(t);
  }, [undo]);

  const load = useCallback(async () => {
    const [o, h, s, w, inv] = await Promise.all([
      supabase.from('orders').select('*').eq('delivery_date', day).in('status', ACTIVE).order('created_at'),
      supabase.from('orders').select('*').eq('status', 'held').order('created_at'),
      supabase.from('settings').select('*').eq('id', 1).single(),
      supabase.from('delivery_windows').select('*').order('sort'),
      supabase.from('inventory_items').select('*').order('kind').order('name'),
    ]);
    const firstErr = o.error ?? h.error ?? s.error ?? w.error ?? inv.error;
    setErr(firstErr ? firstErr.message : '');
    setOrders((o.data ?? []) as Order[]);
    setHeld((h.data ?? []) as Order[]);
    setSettings(s.data as Settings);
    setWindows((w.data ?? []) as Window[]);
    setInventory((inv.data ?? []) as InventoryItem[]);
  }, [day]);

  useEffect(() => {
    load();
    const t = setInterval(load, 20000); // new orders appear within 20 seconds
    return () => clearInterval(t);
  }, [load]);

  async function setStatus(o: Order, status: Status, extra: Partial<Order> = {}, recordUndo = true) {
    const { error } = await supabase.from('orders').update({ status, ...extra }).eq('id', o.id);
    if (error) { setErr(error.message); return; }
    if (recordUndo) {
      const before: Partial<Order> = { held_reason: o.held_reason, delivered_by: o.delivered_by };
      setUndo({
        label: `${o.code} moved to ${STATUS_LABEL[status] ?? status}`,
        run: async () => { await setStatus(o, o.status, before, false); },
      });
    }
    load();
  }

  async function cancelOrder(o: Order) {
    const printed = !['new', 'held', 'pending_payment'].includes(o.status);
    const msg = printed
      ? `${o.code}'s card is already printed. Your policy is no refund after printing.\n\nCancel AND refund ${usd(o.total_cents)} anyway?`
      : `Cancel ${o.code} and refund ${usd(o.total_cents)} to the customer?`;
    if (!confirm(msg)) return;
    const reason = prompt('Reason (optional, for your records):') ?? '';
    const { data, error } = await supabase.functions.invoke('cancel-order', { body: { order_id: o.id, reason } });
    if (error) {
      let m = 'Could not cancel the order.';
      try { const j = await (error as { context?: Response }).context?.json(); if (j?.error) m = j.error; } catch { /* default */ }
      setErr(m);
    } else {
      setErr('');
      alert(`${data.order_code} ${data.status === 'refunded' ? 'cancelled and refunded.' : 'cancelled.'}`);
    }
    load();
  }

  async function updateSettings(patch: Partial<Settings>) {
    const { error } = await supabase.from('settings').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', 1);
    if (error) setErr(error.message); else load();
  }

  async function setOnHand(item: InventoryItem, value: number, recordUndo = true) {
    const next = Math.max(0, value);
    const prev = Number(item.on_hand);
    const { error } = await supabase.from('inventory_items')
      .update({ on_hand: next, updated_at: new Date().toISOString() }).eq('id', item.id);
    if (error) { setErr(error.message); return; }
    if (recordUndo && next !== prev) {
      setUndo({
        label: `${item.name}: ${prev} → ${next} ${item.unit}`,
        run: async () => { await setOnHand({ ...item, on_hand: next }, prev, false); },
      });
    }
    load();
  }
  const restock = (item: InventoryItem, amount: number) => setOnHand(item, Number(item.on_hand) + amount);

  const paid = orders.filter((o) => o.status !== 'held');
  const revenue = paid.reduce((n, o) => n + o.total_cents, 0);
  const toBuild = orders.filter((o) => o.status === 'new' || o.status === 'card_printed').length;
  const perWindow = (id: string) => orders.filter((o) => o.window_id === id).length;
  const lowCount = inventory.filter((i) => Number(i.on_hand) <= Number(i.reorder_at)).length;
  const isToday = day === todayET();

  const prep = useMemo(() => {
    const m: Record<string, number> = {};
    orders.filter((o) => o.status === 'new' || o.status === 'card_printed').forEach((o) => { m[o.flower_id] = (m[o.flower_id] ?? 0) + 1; });
    return m;
  }, [orders]);

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">Belle Bataille<br /><span style={{ fontSize: 16, opacity: .7 }}>Studio</span></div>
        <nav>
          <button className={tab === 'orders' ? 'on' : ''} onClick={() => setTab('orders')}>Orders</button>
          <button className={tab === 'held' ? 'on' : ''} onClick={() => setTab('held')}>Held for review {held.length > 0 && <span className="badge">{held.length}</span>}</button>
          <button className={tab === 'inventory' ? 'on' : ''} onClick={() => setTab('inventory')}>Inventory {lowCount > 0 && <span className="badge">{lowCount}</span>}</button>
        </nav>
        {settings && (
          <div className="note">
            Daily cap {settings.daily_cap} ({windows.map((w) => w.cap).join(' / ')}) · Last same-day order {settings.same_day_cutoff.slice(0, 5)} · Closed Mondays · Booking 30 days out · ZIPs {settings.delivery_zips.join(', ')}
          </div>
        )}
        <div className="who">{email}<br /><button onClick={() => supabase.auth.signOut()}>Sign out</button></div>
      </aside>

      <main>
        {undo && (
          <div className="undo">
            <span>{undo.label}</span>
            <button className="btn sm" onClick={async () => { const u = undo; setUndo(null); await u.run(); }}>Undo</button>
            <button className="x" aria-label="Dismiss" onClick={() => setUndo(null)}>✕</button>
          </div>
        )}
        {err && <div className="alert"><span className="err">{err}</span><button className="btn sm ghost" onClick={load}>Retry</button></div>}
        {settings && !settings.accepting_orders && <div className="paused">Orders are paused. Customers can&apos;t check out until you resume.</div>}

        {tab === 'orders' && (
          <>
            <div className="top">
              <div>
                <span className="eyebrow">{isToday ? 'Today' : 'Delivery day'}</span>
                <h1>{new Date(day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</h1>
              </div>
              <div className="controls">
                <input className="field" type="date" value={day} onChange={(e) => setDay(e.target.value || todayET())} />
                {!isToday && <button className="btn ghost sm" onClick={() => setDay(todayET())}>Today</button>}
                {settings && isAdmin && (
                  <>
                    <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                      <input type="checkbox" checked={settings.courier_enabled} onChange={(e) => updateSettings({ courier_enabled: e.target.checked })} /> Courier backup
                    </label>
                    <button className={`btn ${settings.accepting_orders ? 'rose' : 'leaf'}`} onClick={() => updateSettings({ accepting_orders: !settings.accepting_orders })}>
                      {settings.accepting_orders ? 'Pause orders' : 'Resume orders'}
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="kpis">
              <div className="kpi">
                <span className="eyebrow">Orders</span>
                <div className="v">{paid.length}<span style={{ fontSize: 18, color: 'var(--muted)' }}> / {settings?.daily_cap ?? 50}</span></div>
                <div className="bar"><div style={{ width: `${Math.min(100, (paid.length / (settings?.daily_cap ?? 50)) * 100)}%` }} /></div>
              </div>
              <div className="kpi">
                <span className="eyebrow">Windows</span>
                {windows.map((w) => (
                  <div key={w.id} className="s" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                    <span>{w.label}</span><b>{perWindow(w.id)} / {w.cap}</b>
                  </div>
                ))}
              </div>
              <div className="kpi">
                <span className="eyebrow">To build</span>
                <div className="v">{toBuild}</div>
                <div className="s">{Object.entries(prep).map(([f, n]) => `${n} ${FLOWER_NAMES[f] ?? f}`).join(' · ') || 'Nothing waiting'}</div>
              </div>
              <div className="kpi">
                <span className="eyebrow">Revenue</span>
                <div className="v">{usd(revenue)}</div>
                <div className="s">incl. {usd(paid.reduce((n, o) => n + o.tip_cents, 0))} tips</div>
              </div>
            </div>

            {held.length > 0 && (
              <div className="alert">
                <b>{held.length} message{held.length > 1 ? 's' : ''} held for review.</b>
                <span className="meta">They won&apos;t print until you approve.</span>
                <button className="btn sm" onClick={() => setTab('held')}>Review</button>
              </div>
            )}

            <div className="board">
              {COLUMNS.map((c) => {
                const list = orders.filter((o) => o.status === c.status || (c.status === 'out_for_delivery' && o.status === 'retry'));
                return (
                  <div className="col" key={c.status}>
                    <h3><span>{c.title}</span><span>{list.length}</span></h3>
                    {list.length === 0 && <div className="empty">Nothing here.</div>}
                    {list.map((o) => (
                      <OrderCard key={o.id} o={o} windows={windows} courier={!!settings?.courier_enabled} setStatus={setStatus} cancel={cancelOrder} onError={setErr} />
                    ))}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === 'held' && (
          <>
            <div className="top"><div><span className="eyebrow">Moderation</span><h1>Held for review</h1></div></div>
            <p className="meta" style={{ margin: 0 }}>
              These messages matched the safety screen. Approve to send them to print, or reject. Rejecting cancels the order and refunds the customer in full automatically.
            </p>
            {held.length === 0 && <div className="panel">Nothing held. 🌹</div>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 12 }}>
              {held.map((o) => (
                <div className="order" key={o.id}>
                  <div className="row"><span className="code">{o.code}</span><span className="tag">{o.held_reason ?? 'flagged'}</span></div>
                  <div className="msg">{o.message}<br /><span style={{ fontSize: 11 }}>— {o.signed_as ?? 'Anonymous'}</span></div>
                  <div className="meta">To {o.recipient_name} · {o.street}, {o.zip} · {o.delivery_date} · {windows.find((w) => w.id === o.window_id)?.label}</div>
                  <div className="meta">From {o.sender_name} · {o.guest_email}</div>
                  <div className="acts">
                    <button className="btn sm leaf" onClick={() => setStatus(o, 'new', { held_reason: null })}>Approve</button>
                    <button className="btn sm rose" onClick={() => cancelOrder(o)}>Reject + refund</button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'inventory' && (
          <>
            <div className="top"><div><span className="eyebrow">Stock</span><h1>Inventory</h1></div></div>
            <div className="panel">
              <table>
                <thead><tr><th>Item</th><th>Type</th><th>On hand</th><th>Reorder at</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {inventory.map((i) => {
                    const on = Number(i.on_hand), at = Number(i.reorder_at);
                    const state = on <= at ? 're' : on <= at * 1.5 ? 'low' : 'ok';
                    return (
                      <tr key={i.id}>
                        <td><b>{i.name}</b></td>
                        <td>{i.kind === 'flower' ? 'Stems' : 'Supply'}</td>
                        <td>{on} {i.unit}</td>
                        <td>{at}</td>
                        <td><span className={`pill ${state}`}>{state === 're' ? 'Reorder' : state === 'low' ? 'Low' : 'OK'}</span></td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <button className="btn sm ghost" disabled={on <= 0} title="Take one restock batch back off" onClick={() => restock(i, -Number(i.restock_batch))}>−{Number(i.restock_batch)}</button>{' '}
                          <button className="btn sm ghost" onClick={() => restock(i, Number(i.restock_batch))}>+{Number(i.restock_batch)} restock</button>{' '}
                          <button className="btn sm ghost" onClick={() => {
                            const v = prompt(`Set ${i.name} on hand to:`, String(on));
                            if (v !== null && v.trim() !== '' && !Number.isNaN(Number(v))) setOnHand(i, Number(v));
                          }}>Count</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="meta" style={{ marginBottom: 0 }}>Tapped by mistake? Hit Undo at the top, or − to take a batch back off. Stock counts are manual for now. Automatic deduction per order comes once Jen confirms stems per mini.</p>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function OrderCard({ o, windows, courier, setStatus, cancel, onError }: {
  o: Order; windows: Window[]; courier: boolean;
  setStatus: (o: Order, s: Status, extra?: Partial<Order>) => void;
  cancel: (o: Order) => void;
  onError: (m: string) => void;
}) {
  const win = windows.find((w) => w.id === o.window_id)?.label;
  const fileRef = useRef<HTMLInputElement>(null);
  const [photoFor, setPhotoFor] = useState<'arranged' | 'delivered' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [thumb, setThumb] = useState<string | null>(null);
  const photoPath = o.delivery_photo_path ?? o.arrangement_photo_path;

  useEffect(() => {
    if (!photoPath) { setThumb(null); return; }
    supabase.storage.from('order-photos').createSignedUrl(photoPath, 3600).then(({ data }) => setThumb(data?.signedUrl ?? null));
  }, [photoPath]);

  function pickPhoto(kind: 'arranged' | 'delivered') {
    setPhotoFor(kind);
    fileRef.current?.click();
  }

  async function onPhoto(file: File | undefined) {
    if (!file || !photoFor) return;
    setUploading(true);
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `${o.code}/${photoFor}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('order-photos').upload(path, file, { contentType: file.type || 'image/jpeg' });
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
    if (error) { onError(`Photo upload failed: ${error.message}`); return; }
    if (photoFor === 'arranged') setStatus(o, 'arranged', { arrangement_photo_path: path });
    else setStatus(o, 'delivered', { delivery_photo_path: path });
  }
  return (
    <div className="order">
      <div className="row"><span className="code">{o.code}</span><span className="tag">{win}</span></div>
      <div className="meta"><b>{FLOWER_NAMES[o.flower_id] ?? o.flower_id}</b> · {usd(o.total_cents)}</div>
      <div className="msg">{o.message}<br /><span style={{ fontSize: 11 }}>— {o.signed_as ?? 'Anonymous'}</span></div>
      <div className="meta">
        {o.recipient_name} · {o.street}{o.unit ? `, ${o.unit}` : ''}, {o.zip}
        {o.recipient_phone ? ` · ${o.recipient_phone}` : ''}
        {o.delivery_notes ? <><br />Note: {o.delivery_notes}</> : null}
      </div>
      <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
      {thumb && <a href={thumb} target="_blank" rel="noreferrer"><img src={thumb} alt={`${o.code} photo`} className="thumb" /></a>}
      {o.status === 'retry' && <span className="tag" style={{ color: 'var(--rose)' }}>Retry · nobody home</span>}
      {PREV[o.status] && (
        <button className="back" onClick={() => setStatus(o, PREV[o.status]!)}>← Move back to {STATUS_LABEL[PREV[o.status]!]}</button>
      )}
      <div className="acts">
        {o.status === 'new' && (
          <>
            <button className="btn sm ghost" onClick={() => printCard(o)}>Print card</button>
            <button className="btn sm" onClick={() => setStatus(o, 'card_printed')}>Card printed</button>
          </>
        )}
        {o.status === 'card_printed' && (
          <>
            <button className="btn sm ghost" onClick={() => printCard(o)}>Reprint</button>
            <button className="btn sm" disabled={uploading} onClick={() => pickPhoto('arranged')}>{uploading ? 'Uploading…' : 'Add photo → Arranged'}</button>
            <button className="back" onClick={() => setStatus(o, 'arranged')}>skip photo</button>
          </>
        )}
        {o.status === 'arranged' && (
          <>
            <button className="btn sm" onClick={() => setStatus(o, 'out_for_delivery', { delivered_by: 'driver' })}>Our driver</button>
            <button className="btn sm ghost" disabled={!courier} title={courier ? '' : 'Turn on Courier backup first'} onClick={() => setStatus(o, 'out_for_delivery', { delivered_by: 'courier' })}>Courier</button>
          </>
        )}
        {(o.status === 'out_for_delivery' || o.status === 'retry') && (
          <>
            <span className="tag">via {o.delivered_by ?? 'driver'}</span>
            <button className="btn sm leaf" disabled={uploading} onClick={() => pickPhoto('delivered')}>{uploading ? 'Uploading…' : 'Drop-off photo → Delivered'}</button>
            <button className="back" onClick={() => setStatus(o, 'delivered')}>delivered, no photo</button>
            {o.status === 'out_for_delivery' && <button className="btn sm ghost" onClick={() => setStatus(o, 'retry')}>Nobody home</button>}
            {o.status === 'retry' && <button className="btn sm ghost" onClick={() => { if (confirm('Second attempt failed? This marks it undeliverable; issue store credit.')) setStatus(o, 'undeliverable'); }}>Failed again</button>}
          </>
        )}
      </div>
      {o.status !== 'delivered' && <button className="back" style={{ color: 'var(--rose)' }} onClick={() => cancel(o)}>Cancel + refund</button>}
    </div>
  );
}

/** Opens a print-ready 4 × 3 card in a new window. */
function printCard(o: Order) {
  const w = window.open('', '_blank', 'width=520,height=420');
  if (!w) return;
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
  const size = o.message.length < 40 ? 20 : o.message.length < 90 ? 16 : 13;
  w.document.write(`<!doctype html><html><head><title>${o.code} card</title>
<link href="https://fonts.googleapis.com/css2?family=Special+Elite&display=swap" rel="stylesheet">
<style>@page{size:4in 3in;margin:0}html,body{margin:0}
.card{width:4in;height:3in;padding:.35in;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;gap:.15in;font-family:'Special Elite',monospace;color:#1e1c1a}
.m{font-size:${size}pt;line-height:1.5;white-space:pre-wrap}.s{font-size:10pt;color:#4a4640}</style></head>
<body><div class="card"><div class="m">${esc(o.message)}</div><div class="s">— ${esc(o.signed_as ?? 'Anonymous')}</div></div>
<script>document.fonts.ready.then(()=>setTimeout(()=>print(),200))</script></body></html>`);
  w.document.close();
}
