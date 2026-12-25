# CardShow

Expo SDK 55, Expo Router and React Native. Use Node 22.13+ and run these commands from the checkout on expo-recovery.

```sh
npm ci
npm run typecheck
npm run lint
npx expo install --check
npx expo export --platform ios
npx expo start --go
```

Supabase sign-in is inactive. Without a TMDB key, Search uses a small sample catalog with first-season data and separate device storage. Poster images require network access. Search for Chernobyl, tap + Add, open Episodes and mark an episode. Return to Watch List, check Profile, then reload and check that progress persists.

The original direct TMDB integration reads EXPO_PUBLIC_TMDB_API_KEY. Expo public variables are visible in the client bundle. Never put a private token there. Use a server proxy before distributing a build with protected credentials.

For local-only validation use `EXPO_OFFLINE=1 npx expo start --go --localhost`. On a cloud host the loopback address cannot reach an iPhone. A remote device needs a reachable Metro URL, including bundle and WebSocket access. Only after permission to expose Metro, use an approved tunnel with `npx expo start --go --tunnel` and an SDK-compatible Expo Go. Stop the tunnel after testing.
