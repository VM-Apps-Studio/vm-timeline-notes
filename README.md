# VM Timeline Notes

An offline-first timeline notes PWA and Android APK (Capacitor 8) built with the **VM Single Design System v1.0** and **Tonal Spec v1.0**.

## Current Version
- **versionName:** `1.8.1`
- **versionCode:** `52`

## Local Development & Tests
No web bundler is required.

```bash
python3 -m http.server 8080
npm test
```

## Architecture
- `css/tokens.css` — Layer 1 design tokens (5-layer Light/Dark/AMOLED surfaces, 6 harmonized accent palettes, locked dimensions/radii/shadows)
- `css/app.css` — Layer 2 component styles (zero hardcoded hex/rgb values, Full-Width Focus Editor & keyboard-docked 1-line toolbar)
- `js/core/ui/` — Shared UI components, custom stacked modals (`vmAlert`/`vmConfirm`/`vmPrompt`), monochrome SVG icons, and shared selectors
- `js/features/` — Timeline Focus Editor, search/highlight, settings, backup/restore, PIN screen lock
- `js/data/` & `js/domain/` — IndexedDB persistence (`timeline-notes`, v2) and pure domain logic
- `native-overlay/` — Native Kotlin overlay applied automatically during CI (`AppUpdateChecker.kt`, `VmUpdatePlugin.kt`, `MainActivity.kt`, `FileProvider` XML)

## Android Build, Signing & Auto-Update
- **CI Build:** `.github/workflows/build-apk.yml` generates the Capacitor Android project, applies `scripts/apply-native-overlay.sh`, signs release APKs with `VM_KEYSTORE_*`, and uploads `vm-timeline-notes-apk`.
- **Release & Auto-Update:** `.github/workflows/publish-release.yml` (Node 24 Actions: `checkout@v6`, `setup-node@v6`, `setup-java@v5`, `setup-gradle@v6`) publishes signed APKs to `VM-Apps-Studio/vm-app-releases` and updates `versions.json` for `vm-timeline-notes`.
- **Maintenance:** `.github/dependabot.yml` checks `github-actions` and `npm` weekly, and `.github/workflows/dependabot-auto-merge.yml` auto-merges safe `patch`/`minor` PRs after CI passes (leaving `major` updates for review).

## Required Repository Secrets
- `VM_KEYSTORE_BASE64`, `VM_KEYSTORE_PASSWORD`, `VM_KEY_ALIAS`, `VM_KEY_PASSWORD` — Persistent 10,000-day Android release keystore so updates install cleanly over older builds.
- `RELEASES_TOKEN` — GitHub token with write access to `VM-Apps-Studio/vm-app-releases`.

## Adding Offline Assets
When adding new JS or CSS files, include them in the `FILES` array inside `sw.js` and bump `CACHE`.
