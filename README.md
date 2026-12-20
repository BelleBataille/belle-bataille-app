# Belle Bataille

Customer app, Studio dashboard and backend for Belle Bataille LLC.

| Part | Tech | Status |
|---|---|---|
| Customer app (`app/`) | Expo / React Native | Phase 1 skeleton |
| Database + sign-in (`supabase/`) | Supabase (Postgres, Auth, Storage, Realtime) | Phase 1 schema ready |
| Payments | Stripe (Apple Pay) | Phase 2 |
| Studio dashboard (`studio/`) | Next.js on Vercel | Phase 3 |

## Run the app on your phone (preview)
1. Install **Expo Go** from the App Store or Google Play.
2. On a computer: `cd app && npm install && npx expo start`
3. Scan the QR code with your phone camera.

## Set up the database
1. Create a Supabase project (owned by Belle Bataille LLC).
2. Run `supabase/migrations/*.sql`, then `supabase/seed.sql` (SQL editor, or `supabase db push`).
3. Make Jen an admin: `update profiles set role = 'admin' where id = '<her user id>';`

See `docs/RULES.md` for the business rules.
