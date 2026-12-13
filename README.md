# Secret Billionaire

A mobile-first business empire simulator set in South Africa. Start at 18 with R0, hustle, build companies, mines and property, trade shares, buy luxury, and race AI tycoons and real players to a billion rands.

**Play:** https://secret-billionaire.netlify.app

## Project layout

| Path | What it is |
| --- | --- |
| `public/index.html` | The whole game: HTML, CSS, JavaScript, synthesized music and sound effects |
| `netlify/functions/leaderboard.mts` | Worldwide leaderboard API (`/api/leaderboard`), stored in Netlify Blobs |
| `netlify.toml` | Netlify settings: publishes `public/`, bundles functions with esbuild |

## Run locally

Open `public/index.html` in a browser to play offline (the worldwide leaderboard needs the Netlify backend).

For the full site with the leaderboard:

```bash
npm install
npx netlify-cli dev
```

## Deploy

The live site is the Netlify project `secret-billionaire`. Connect this repository to it in Netlify (Project configuration → Build & deploy → Link repository) and every push to `main` will redeploy automatically.

## Leaderboard API

- `GET /api/leaderboard?id=<player id>` – top 100 players, total count and your own rank
- `POST /api/leaderboard` – `{ id, alias, town, nw, day, age }` submits your score
- `DELETE /api/leaderboard?id=<player id>` – removes your entry

Each player writes only their own entry, keyed by a hash of their private id. Scores that are impossible for the player's game day are rejected, and requests are rate-limited per IP.

## Licence

Released under the [MIT License](LICENSE): anyone may use, copy, modify and share the code, as long as the copyright notice is kept.
