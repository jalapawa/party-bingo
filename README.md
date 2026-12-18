# Party Bingo

A party game for phones. Everyone gets a bingo board, types in their own numbers, and flips them into challenges during the party. Someone who saw you do a challenge confirms it with their PIN or witness QR. Complete a row, column or diagonal for a bingo.

One codebase builds the Android app and a website (GitHub Pages), so friends without the app play in the browser. No server: a game is a 10-character code, and every phone rebuilds the same shuffled challenge list from it.

## How a game works

1. **Set up**: Strangers and Undercover are always in; switch Social media, Drinks and House party on or off (hold one to see an example). Pick the board size (3×3 to 5×5), how many challenges may be open at once (1–5 or no limit, default 3) and the cooldown between flips (off to 15 min, default 5).
2. **Create game**: shows a QR code with a link like `https://jalapawa.github.io/party-bingo/#g=7K2F-QX9M-4T`, plus the code itself for typing. Any phone camera opens the link in the browser; the app's Join screen scans it too.
3. **Pick your numbers**: each square gets a different number from 1 to the number of challenges in play. Lucky fill fills the rest. Lock in starts the game.
4. **Play**: flip a number to see its keyword, tap the keyword for the full challenge (with its difficulty, 1 to 3 stars). The same number hides the same challenge for everyone.
5. **Get it confirmed**: a witness types their 4-digit PIN on your phone (hidden), or, in the app, you scan the witness QR on their My PIN screen. A confirmed challenge ends the cooldown, so you can flip the next number straight away.
6. **Bingo**: a finished row, column or diagonal lights up and earns a joker. A joker swaps an open challenge's number for a new one.

## Under the hood

| Part | Where |
| --- | --- |
| Game code (45 bits + check character, Crockford base32) | `engine/gameCode.ts` |
| Seeded shuffle of the challenge list (RankIt's mulberry32 + Fisher–Yates) | `engine/deck.ts`, `engine/random.ts`, `engine/shuffle.ts` |
| Open limit, cooldown, bingo lines, jokers | `engine/board.ts` |
| Witness PIN (valid when hash(game, PIN) % 50 = 0) and witness QR | `engine/witness.ts` |
| Challenges (permanent ids, versioned) | `content/challenges.v3.en.json` |
| Screens (expo-router) | `app/` |
| Saved settings and the running game (zustand + AsyncStorage / browser storage) | `store/` |

The challenge list's `version` goes into every game code. When the list changes, bump the version so old codes don't point at different challenges. Never reuse a challenge id.

## Develop

```sh
npm install
npm start          # Expo dev server (press a for Android, w for web)
npm test           # engine tests
npm run typecheck
npm run build:web  # website export into dist/
```

`npx tsx scripts/valid-pin.ts <game code>` prints a valid witness PIN for a game, handy for testing on one phone.

## Releases

- **Website**: every push to `main` builds and publishes it with `.github/workflows/pages.yml`. One-time setup: Settings › Pages › Source: **GitHub Actions**.
- **Android APK**: push a tag like `v0.1.0` (or run the "Android release" workflow by hand). Same workflow as RankIt. Each release also carries `party-bingo.apk`, which the website's Download app button links to (`releases/latest/download/party-bingo.apk`).
