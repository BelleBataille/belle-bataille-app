# Belle Bataille app — business and working rules

Belle Bataille LLC (Fort Lauderdale) sells a $99 mini arrangement plus a custom printed 4×3 card ("a Message"), delivered same day or booked ahead.

## Layout
- `app/` — customer app (Expo / React Native, TypeScript). Read `app/AGENTS.md` before touching Expo APIs.
- `supabase/migrations/` — schema, business rules, row-level security. `supabase/seed.sql` — starting data.
- `studio/` (Phase 3) — Studio dashboard (Next.js on Vercel).

## Business rules (database is the source of truth; UI mirrors it)
- $99 mini + $10 delivery + optional tip ($0/5/10/15). Server recalculates every total before charging.
- Flowers: Roses, Orchids, Calla Lily, Bird of Paradise.
- Daily cap 50; windows 10–2 (20), 2–6 (20), 6–9 pm (10). Same-day cutoff 5:00 pm ET. Closed Mondays. Booking up to 30 days ahead.
- Delivery ZIPs 33301, 33304, 33316; other ZIPs join a waitlist.
- Card message max 140 chars. Anonymous requires an account. Flagged messages are `held` for review. Opted-out recipients never receive a Message.
- Edit/cancel only before the card prints (`new`). No refunds after printing; damaged on arrival → photo within 24h → replacement or refund.
- Social: anyone browses; posting unlocks after a first paid order; 3 valid reports = muted.

## Working rules
- Never commit secrets; keys live in git-ignored `.env` files and EAS/Vercel secrets.
- Orders are created only by server code after Stripe confirms payment.
- Every schema change is a new migration; never edit an applied one.
- Work on a branch and open a PR; don't push to `main` directly.
- Run `npm run typecheck` in `app/` before calling work done.
