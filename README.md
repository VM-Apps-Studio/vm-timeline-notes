# VM Timeline Notes

An offline-first timeline notes PWA and Android APK (Capacitor 8) built with the **VM Single Design System v1.0** and **Tonal Spec v1.0**.

## Current Version
- **versionName:** `1.3.1`
- **versionCode:** `3`

## Local Development & Tests
No web bundler is required.

```bash
python3 -m http.server 8080
npm test
```

## Architecture
- `css/tokens.css` — Layer 1 design tokens (5-layer Light/Dark/AMOLED surfaces, 6 harmonized accent palettes, locked dimensions/radii/shadows)
- `css/app.css` — Layer 2 component styles (zero hardcoded hex/rgb values)
- `js/core/ui/` — Shared UI components, custom stacked modals (`vmAlert`/`vmConfirm`/`vmPrompt`), monochrome SVG icons, and shared selectors
- `js/features/` — Timeline Focus Editor, keyboard-docked 1-line formatting toolbar, search/highlight, settings, backup/restore, PIN screen lock
- `js/data/` & `js/domain/` — IndexedDB persistence (`timeline-notes`, v2) and pure domain logic
- `native-overlay/` — Native Kotlin overlay applied automatically during CI (`AppUpdateChecker.kt`, `VmUpdatePlugin.kt`, `MainActivity.kt`, `FileProvider` XML)

## Android Build & Hybrid In-App Auto-Update
- **CI Build:** `.github/workflows/build-apk.yml` generates the Capacitor Android project, applies `scripts/apply-native-overlay.sh`, signs with `DEBUG_KEYSTORE`, and uploads `vm-timeline-notes-apk`.
- **Release & Auto-Update:** `.github/workflows/publish-release.yml` (Node 24 Actions: `checkout@v6`, `setup-node@v6`, `setup-java@v5`, `setup-gradle@v6`) publishes the signed APK to `VM-Apps-Studio/vm-app-releases` and updates `versions.json` for `vm-timeline-notes`.
- **In-App Updater:** `AppUpdateChecker.kt` checks `https://raw.githubusercontent.com/VM-Apps-Studio/vm-app-releases/main/versions.json` on app launch and manually from **Settings → Check for Updates**. Downloads to `cacheDir/updates/*.apk.part`, validates integrity (API 28+ `longVersionCode`, API 33+ `PackageInfoFlags.of(0)`), sanitizes release notes, and auto-resumes installation in `onResume()` after the user enables "Install unknown apps".

## Required Repository Secrets
- `DEBUG_KEYSTORE` — Base64-encoded persistent Android keystore so updates install cleanly over older builds.
- `RELEASES_TOKEN` — GitHub token with write access to `VM-Apps-Studio/vm-app-releases`.

## Adding Offline Assets
When adding new JS or CSS files, include them in the `FILES` array inside `sw.js` and bump `CACHE`.
