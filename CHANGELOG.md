# Changelog

## 1.0.0 — 2026-12-30

First public-release candidate.

### Security and privacy
- API keys moved to **Obsidian SecretStorage** (requires Obsidian **1.11.4+**); legacy keys in `data.json` are migrated and removed automatically.
- Remote provider endpoints now require **HTTPS**; plain HTTP is limited to localhost, private LAN addresses, `.local`, or local `ollama` hostnames. Ollama detection no longer treats arbitrary remote hosts as local.
- UI preferences (advanced mode, handoff font size, handoff column widths) moved from `localStorage` to plugin settings (`data.json`) and removed from browser storage.
- Added [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md), English README, privacy/network disclosures, and PHI guidance.

### Added
- “Cargar ejemplo” synthetic demo case (ribbon-free: key banner, main menu, and settings onboarding).
- English documentation (`README.md`); Spanish docs moved to `README.es.md`.
- CI workflow (typecheck, unit tests, build, Playwright E2E), release tag/manifest validation, issue templates, PR template, and contributing guide.
- Manifest `authorUrl`, clearer AI description, and `minAppVersion` set to 1.11.4.

### Fixed
- Word export is a real standard `.docx` (Office Open XML ZIP) with preview/download fallback in the mockup.
- Mobile Pixel 9 (360×732) touch targets, handoff header layout, sticky topbar/navbar reserve, and rotated fullscreen controls.
- Earlier 0.9.x fixes: consolidated menu/focus mode, removed duplicated quick bar and paste button, handoff “Ir →” opens the patient, controlled nav/settings layout.

## 0.9.3 and earlier
- Iterative development releases: mobile-first panel, beds, templates, guardians, multi-provider AI, handoff table, `.docx` export, Playwright E2E, accessibility/touch fixes.
