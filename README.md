# Faith Companion

> Bilingual Christian worship, Scripture, devotionals, and community companion app built for Web & Android (`com.faithcompanion.lyrics`).

- **Stable Production Baseline:** `v1.3.0` (on `master`)
- **Active Development Branch:** `Release-2.0.0` (feature branches merge into `Release-2.0.0` before final release)

---

## Current Feature Set (v1.3.0 Baseline)

- **Songbooks (Offline-First):** Bundled **Hymns**, **Choruses**, **Supplement**, **ఆరాధన గీతాలు (Aradhana Geethalu)**, and **Christmas Carols**, plus user-created & imported **Custom Songbooks** (`@capacitor/filesystem`).
- **Multi-Script & Romanized Search:** Client-side search (`Fuse.js` + `Sanscript`) across English and Telugu titles/lyrics, with Sticky Notes, Favorites, History, and Church `.pptx` slide export (`pptxgenjs`).
- **Daily Devotionals:** **Daily Bread** (English) and **Streams in the Desert** (English & Telugu `ఎడారిలో సెలయేర్లు`) with cloud override sync (`Firebase Firestore`) and local reminders (`@capacitor/local-notifications`).
- **Streaks & Badges:** Daily reading streaks, milestone badges, and celebration modals.
- **Themes & Seasonal Icon:** 20 curated dark & Christmas palettes + `pure-amoled` low-power mode + dynamic Android seasonal launcher icon (`AppIconManager`).

---

## Tech Stack

- **Frontend:** React 18, Vite 5, Tailwind CSS 3, Lucide Icons
- **Mobile / Native:** Capacitor 6 (`@capacitor/android`, `minSdkVersion 24`, `targetSdkVersion 36`, Filesystem, Share, Local & Push Notifications, Keep Awake, App Update)
- **Cloud & Storage:** Firebase 12 (Firestore, Auth, Analytics, FCM) + **Cloudflare R2** planned in `2.0.0` for audio streaming and chaptered spiritual books
- **Utilities:** `fuse.js`, `sanscript`, `pptxgenjs`, `html2canvas`

---

## Development Setup

```bash
# Install dependencies
npm install

# Run local web dev server
npm run dev

# Build production bundle (dist/)
npm run build

# Lint codebase
npm run lint

# Sync web assets into Android Capacitor project
npx cap sync android
```

---

## Branching Workflow

- `master` — Stable released version (`v1.3.0`). Kept untouched during 2.0.0 development.
- `Release-2.0.0` — Integration branch for the 2.0.0 redesign (documentation, schemas, core shell, and verified feature branches).
- Feature milestones (e.g., Core Shell & Theme System, Devotional Reader, Audio Albums, Standalone Bible, Discover + Plans + Literature, Me + Prayer Wall) are developed in focused branches off `Release-2.0.0`.

See [ROADMAP.md](./ROADMAP.md) for the locked `2.0.0` architecture and `2.0.x` backlog.
