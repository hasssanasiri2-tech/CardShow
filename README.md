# CardShow

CardShow runs on the official Next.js App Router with React and TypeScript.

## Requirements

- Node.js `>=22.13.0`
- `.env.local` containing the existing CardShow Supabase and TMDB settings (copy `.env.example` and fill it locally)

## Environment variables

- `TMDB_API_KEY`: server-only TMDB credential. Never prefix it with `NEXT_PUBLIC_`.
- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: browser-safe Supabase publishable/anonymous key. RLS remains the security boundary.

`.env.local` is ignored by Git and must never be committed.

## Commands

```bash
npm install
npm run dev
npm run build
npm run start
```

For iPhone development on the same Wi-Fi network:

```bash
npm run dev:iphone
```

This starts:

- Next.js on `0.0.0.0:3000`
- the local TMDB development proxy on `127.0.0.1:3005`

## Architecture

- `app/page.tsx` is the stable server mount point.
- `components/CardShowApp.tsx` owns interactive client UI.
- browser data requests use same-origin routes under `app/api/`.
- TMDB credentials remain server-side.
- Supabase browser/server clients remain separated under `utils/supabase/`.
- `components/auth/AuthProvider.tsx` owns the persistent session and PKCE callback exchange.
- `services/` contains user-scoped Supabase operations and sanitized error reporting.
- Watch List data uses Supabase as the authenticated cloud source with localStorage as the offline and legacy-data fallback.
- Episode progress, ratings, reviews, lists, profiles, social activity, notifications, and storage use the reconciled Supabase schema.

## Supabase

The deployed project must include the reconciled tables and RLS policies for `profiles`, `watchlist`, `episode_progress`, `ratings`, `reviews`, `review_likes`, `review_comments`, `lists`, `list_items`, `friendships`, `follows`, `notifications`, and `activity_events`, plus the `avatars` and `review-images` buckets.

All browser writes include the active authenticated user ID and are constrained by RLS. CardShow never uses a service-role key in the frontend.

The `.openai/hosting.json` project metadata is retained, but the local and
production application runtime is official Next.js.
