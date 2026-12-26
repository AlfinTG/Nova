# Nova

**A calm home for your year.** Nova is a free, open source student growth app. Its assistant is called Nova too: talk in plain words and Nova runs the app for you.

Open it on a laptop or phone, set up in 30 seconds, and get one quiet place for habits, goals, study, health, notes and Nova. No login. No ads. Your data stays on your device.

**Live app:** https://nova-4bcp1b.freebuff.site

Built by [Alfin Tom George](https://github.com/AlfinTG), a second year B.Tech CSE student in Indore, India. Free for every student. MIT licence.

## What Nova can do

Nova is the heart of the app. Students talk in plain words and Nova does the work through the same action layer the buttons use.

| Say this to Nova | What happens |
| --- | --- |
| `drank 3 glasses of water` | Water goes up by 3 glasses (out of 8) |
| `slept 6 hours` | Sleep is logged for last night |
| `add habit jog 15 min` | A new habit is added |
| `mark read done` | The matching habit is ticked for today |
| `my mood is 7` | Mood is logged on the daily check in |
| `set a goal to finish GATE maths by March` | A goal is added with a due date |
| `switch to ocean theme` | The whole app switches to Midnight Ocean |
| `what are my deadlines this week` | Nova lists what is due in the next 7 days |
| `plan my evening` | Nova builds a short plan from your real day |
| `add exam DBMS on 12 Jan` | The exam is added to Study with a countdown |
| `log study 2 hours DSA` | A study session is logged and the weekly chart updates |
| `what is my weakest area` | Nova reads your Life Wheel and names the lowest area |

Nova can also change your name, main goal, year word, theme, water, sleep, steps, mood, reading, journal line, study sessions, exams, assignments, attendance, timetable, life wheel, area goals and focus map bubbles. Chat history is kept per profile on your device.

**How Nova answers.** The browser only talks to its own origin (`/api/nova`). The server proxy holds the key in `GEMINI_API_KEY` (and an optional `GEMINI_MODEL`), so no key, model name or provider name ever reaches the browser or the UI. If the key is missing, the server is offline or the call fails, Nova falls back to a solid built in command parser in `client/src/lib/novaLocal.ts` and the app keeps working.

## Screenshots

All screenshots use sample data and show the live app.

### Laptop

| Today (Lavender Dark) | Today (Midnight Ocean) |
| --- | --- |
| ![Today in Lavender Dark](docs/screenshots/today-laptop-lavender.webp) | ![Today in Midnight Ocean](docs/screenshots/today-laptop-ocean.webp) |

| Study | Your year |
| --- | --- |
| ![Study](docs/screenshots/study-laptop-lavender.webp) | ![Year](docs/screenshots/year-laptop-lavender.webp) |

![Nova chat](docs/screenshots/nova-chat-laptop.webp)

### Phone

| Today (Lavender Dark) | Today (Midnight Ocean) | Study |
| --- | --- | --- |
| ![Today phone](docs/screenshots/today-phone-lavender.webp) | ![Today phone ocean](docs/screenshots/today-phone-ocean.webp) | ![Study phone](docs/screenshots/study-phone-lavender.webp) |

| Your year | Nova chat |
| --- | --- |
| ![Year phone](docs/screenshots/year-phone-lavender.webp) | ![Nova chat phone](docs/screenshots/nova-chat-phone.webp) |

## What is inside

- **Today:** water counter out of 8, sleep with a 7 night chart and average, move ring, habits checklist with streaks, best count and a Slip button, reading card, daily check in sliders, one line a day.
- **Study:** today's classes, attendance per subject with percentages, assignment and exam deadlines with days left, a 25/5 focus timer that logs study minutes, weekly study chart.
- **Year:** Life Wheel radar with 8 areas and one line goals, "Lowest right now" callout, your 2027 word, goals, and a calendar heatmap of logged days.
- **Map:** a draggable bubble map around "Your 2027 focus" (Exams, Hackathons, College, Projects, Health, Savings). Add, rename, remove and drag.
- **Notes:** every one line a day, searchable.
- **Me:** name, profile switch, themes, export and import JSON, reset, and a plain note about privacy.
- **Motion:** tab switches use a quiet 0.3 second fade and sweep or clip reveal, one style per screen. Motion turns off when the device asks for reduced motion.
- **Voice:** Nova works by voice as well as text. Tap the mic in the assistant panel, speak, and your words go into the input and send. Nova reads the reply aloud, each reply has a speaker button, and a mute toggle makes it text only. The spoken reply is the same text shown, with markdown marks removed. When the browser has no speech support, the mic is hidden with a short note and typing still works.
- **Themes:** Lavender Dark (default), Midnight Ocean, Paper Light, Warm Stone, Forest, Ember. Every theme passes body text contrast at 4.5:1 or better (`npm run check:contrast`).
- **PWA:** installs on Android home screen with its own icon, opens standalone, and the UI works offline after the first visit.

## Run it locally

Needs Node 20 or newer.

```bash
npm install
npm run build      # downloads fonts, makes icons, builds the client
npm start          # serves the app and Nova proxy on http://localhost:8787
```

Open http://localhost:8787.

For development with hot reload, use two terminals:

```bash
npm run dev:server   # Nova proxy on http://localhost:8787 (optional)
npm run dev:client   # Vite on http://localhost:5173, proxies /api to the server
```

If you only run the client, Nova still works with the local parser.

### Environment variables (names only)

Copy `.env.example` to `.env` for local runs. Never commit `.env` or any key.

| Name | Needed | What it does |
| --- | --- | --- |
| `GEMINI_API_KEY` | No | Turns on the live assistant through the server proxy. Without it, the local parser answers. |
| `GEMINI_MODEL` | No | Optional model override. Defaults to `gemini-2.5-flash`. |
| `PORT` | No | Port for the Node server. Defaults to `8787`. |

On the Freebuff Site deployment, add `GEMINI_API_KEY` in **Sites, Secrets** (not in the repo). On Render, add it in the service's Environment settings.

Make a free key at Google AI Studio for the live path. Never put a key in client code, the repo, the HTML or chat.

## Self host

**One Node server (Render, Railway, Fly, a VPS, or your laptop).** The repo includes `render.yaml`.

1. Fork or clone this repo.
2. On Render: New, Blueprint, pick the repo. Render reads `render.yaml`.
3. Build command: `npm install && npm run build`. Start command: `npm start`.
4. Optional: add `GEMINI_API_KEY` as a secret environment variable.

The Express server in `server/index.mjs` serves `client/dist`, `/api/health` and `/api/nova`, and falls back to `index.html` for app routes.

**Freebuff Site or Cloudflare Workers.** `freebuff-site.json` points at `server/worker.mjs` (static assets from `client/dist` plus `/api/nova`) and `server/nova-core.mjs`. Build the client first, add `GEMINI_API_KEY` as a secret, then deploy.

**Static only.** The `client/dist` folder is a complete static app. Host it anywhere. Nova uses the local parser unless you also host the proxy.

## Install on your phone and laptop

**Android (Chrome):** open the live link, tap the three dot menu, tap **Add to home screen** or **Install app**. Nova opens full screen from its own icon. After the first visit it opens offline.

**iPhone (Safari):** open the link, tap Share, then **Add to Home Screen**.

**Laptop (Chrome or Edge):** open the live link. Click the install icon at the right of the address bar, or the menu, **Cast, save and share**, **Install page as app**. On Firefox or Safari just use it in a tab.

## Share it with friends

Send them the link: **https://nova-4bcp1b.freebuff.site**

They need no account and no setup call. Each student's data stays on their own device. Two friends sharing one laptop can each tap **Me**, then **+ Add profile**, and keep separate data and separate Nova chats.

## Your data and privacy

Everything lives in this browser's local storage. Nova has no accounts and no database. When you talk to Nova, a short summary of your day goes to the server only to answer that message. Nothing is stored there. Export a JSON backup in **Me** before clearing your browser, and import it on another device to move.

## Project layout

```
client/            React, Vite, TypeScript app
  src/lib/         action layer, local Nova parser, store, export/import
  src/screens/     Today, Study, Year, Map, Notes, Me, Setup
  src/components/  shared UI and the floating Nova dock and chat
  public/          manifest and service worker (fonts and icons are generated)
server/            Express server, edge worker and the shared Nova prompt
scripts/           icons, fonts, contrast check, screenshot capture
docs/screenshots/  images used in this README
.github/workflows/ refreshes screenshots from the live app
```

Checks: `npm run build` (type check and production build) and `npm run check:contrast` (all theme colours).

## Notes for developers

- Nova's model call goes through `/api/nova` only. Keep provider names and keys out of the client.
- Every app change goes through `client/src/lib/actions.ts`. Both UI buttons and Nova call the same actions, so the app stays in sync.
- The local parser in `client/src/lib/novaLocal.ts` is the safe fallback. Add new phrases there first, then mirror them in the system prompt in `server/nova-core.mjs`.
- Voice uses the browser's own speech recognition and speech synthesis through `client/src/lib/voice.ts`. Keep all spoken text plain by passing replies through `stripMarkdown`.
- The service worker (`client/public/sw.js`) caches the app shell and static assets. Bump `CACHE` when you change caching behaviour.
- Screenshots are captured from the live app by `scripts/capture-screenshots.mjs`, run by the GitHub Action.

## Status

- Production build, six themes, responsive layout, offline load, export and import, profiles, and the local Nova parser were tested in a real browser on the live site.
- The live AI path (`GEMINI_API_KEY`) needs a key on the host. It has not been tested with a key yet, so the local parser is the tested path today.

## Licence

MIT. See [LICENSE](LICENSE). Contributions welcome, see [CONTRIBUTING.md](CONTRIBUTING.md).
