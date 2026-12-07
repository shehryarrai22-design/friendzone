# FriendZone

A private shared group chat for Abdullah, Shehryar and Rayyan.

## Stack
- React + Vite
- Supabase Auth for password-protected access
- Supabase Postgres + Realtime for shared persistent messages

## Supabase setup (one time)

1. Create a free Supabase project.
2. In **Authentication → Providers → Email**, keep Email enabled. Turn off **Confirm email** (these are internal username-style accounts, not real email addresses).
3. In **Authentication → Users**, create these three users manually, using the exact email addresses below and a different strong password for each:
   - `abdullah@friendzone.local`
   - `shehryar@friendzone.local`
   - `rayyan@friendzone.local`
4. Open **SQL Editor**, paste and run all of `supabase/setup.sql`.
5. In **Project Settings → API**, copy the Project URL and the publishable/anon key.
6. In Vercel → Project → Settings → Environment Variables, add:
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase publishable/anon key
7. Redeploy the Vercel project.

Never put the Supabase service-role key in Vercel frontend variables or in this repository.

## Deploy
Import this GitHub repository into Vercel. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.

The login dropdown is not a security boundary by itself: Supabase Auth verifies each password, and database policies restrict access to the three named accounts. Messages are shared and persist in the database.

Photo/file sharing, typing indicators, and read receipts are not included in this first version.
