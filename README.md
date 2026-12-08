<p align="center">
  <img src="./docs/images/cineflix-banner.svg" width="100%" alt="Cineflix — Movies, TV shows, and live sports">
</p>

# Cineflix

Discover movies and TV shows, explore live sports and channels, and resume your watch history from a local profile. Cineflix is built with **React**, **Vite**, and **Tailwind CSS**, with **TMDB** metadata served through a **Cloudflare Worker**.

[Features](#features) · [Run locally](#run-locally) · [Architecture](#architecture) · [Deploy](#deploy-to-cloudflare-workers)

## Features

| Discover | Make it yours |
| --- | --- |
| Browse featured titles and studio collections. | Create local profiles with separate My List and Continue Watching history. |
| Search movies and shows, browse episodes, and find related titles. | Resume titles and episodes from your viewing history. |
| Explore live and upcoming matches and TV channels. | Save favorite live channels and install supported production builds as a PWA. |

Previously cached same-origin resources can be reused offline. Streaming requires an internet connection.


## Run locally

Use **Node.js 22.12 or later** and npm.

```bash
git clone https://github.com/Gmjad27/cineflix.git
cd cineflix
npm ci
```

Create a `.env.local` file in the project root. Set `VITE_API` to the full URL of your running TMDB proxy, including `/api/tmdb`, with no trailing slash. The proxy must allow requests from your Vite origin. If you are using the bundled Worker without CORS configuration, use the same-origin Worker preview below.

```dotenv
VITE_API=https://your-worker.example.com/api/tmdb
```

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) and choose a viewing profile. Vite prints the actual URL if the default port is in use. Restart Vite after changing `.env.local`.

## Preview with a local Cloudflare Worker

Use this setup to test Cineflix and the TMDB proxy on the same local origin.

1. Set `VITE_API=/api/tmdb` in `.env.local`.
2. Create `.env.worker.local` with `TMDB_API_KEY=your_tmdb_api_key`. Keep the key in the Worker environment. `VITE_` variables are included in the client bundle.
3. Build the frontend and start Wrangler.

   ```bash
   npm run build
   npx wrangler dev --env-file .env.worker.local
   ```

4. Open the Worker URL printed by Wrangler. Rebuild after editing frontend code because Wrangler serves the generated `dist/` directory.

## Main routes

| Route | Purpose |
| --- | --- |
| `/profiles` | Choose, add, or manage a local profile |
| `/` | Featured titles, Continue Watching, studios, and discovery rows |
| `/movies` and `/tv` | Browse movies and TV shows |
| `/search` | Search titles, genres, or studios |
| `/studio/:id` | Browse a studio collection |
| `/viewall` | Browse all titles from a collection row |
| `/watch/:type/:id` | View title details and select an episode |
| `/live` | Browse live matches, upcoming events, and TV channels |
| `/profile` | Manage the active profile and My List |

## Architecture

```mermaid
flowchart LR
    UI["Cineflix in the browser"]
    Worker["Cloudflare Worker"]
    TMDB["TMDB catalog"]
    Live["Live sports API"]
    Storage["Browser storage"]
    UI <-->|Catalog and live requests| Worker
    Worker <--> TMDB
    Worker <--> Live
    UI <-->|Profiles and viewing history| Storage
```

The Worker also serves the production frontend. Vite handles frontend development, and the local Worker preview lets you exercise the proxy and frontend together.


## Project layout

| Path | Contents |
| --- | --- |
| `src/pages/` | Browse, search, profile, title details, and player screens |
| `src/components/` | Navigation, featured banners, cards, and content rows |
| `src/content/` | TMDB integration, studio configuration, and live channel data |
| `src/context/` and `src/utils/` | Profile state, connectivity, local storage, and watch navigation |
| `public/` | App icons, manifest, and service worker |
| `worker/index.js` | TMDB and live API proxy handlers with frontend asset serving |
| `wrangler.jsonc` | Worker entry point, asset binding, and SPA fallback |

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite with hot reload |
| `npm run build` | Generate the production build in `dist/` |
| `npm run preview` | Serve the production frontend locally |
| `npm run lint` | Run ESLint |
| `npm run preview:worker` | Build and start a Worker preview with the configured environment |

## Deploy to Cloudflare Workers

Set `VITE_API=/api/tmdb` for the production build. With Wrangler authenticated to your Cloudflare account, store the TMDB key as a Worker secret and deploy.

```bash
npx wrangler secret put TMDB_API_KEY
npm run deploy:worker
```

`wrangler.jsonc` serves the frontend from `dist/` and provides SPA fallback for direct links. To test proxy endpoints locally, use the Worker preview. The Vite preview command serves only the frontend.

## Data and playback

Profiles, My List, and Continue Watching are stored in the current browser. Clearing site data also removes them. Catalog availability depends on TMDB, while playable titles and channels depend on their respective providers.

<p align="center"><img src="./public/icons/icon-192.png" width="40" height="40" alt=""><br>Built by Girish Jadav.</p>
