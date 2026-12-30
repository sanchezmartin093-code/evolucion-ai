# Contributing — Evolución AI

Thanks for helping improve Evolución AI! It is a clinical documentation aid used with sensitive data, so privacy and careful review matter.

## Ground rules

- **Never use real patient data** in code, tests, fixtures, screenshots, issues, or PRs. Use synthetic examples like the ones in `src/examples.ts` or `mockup/`.
- Do not include API keys, tokens, or vault data in commits.
- Keep the plugin **mobile-compatible** (no Node/Electron APIs in `src/`; test against the Pixel 9 E2E project).
- Do not add runtime dependencies without prior discussion in an issue; the plugin currently has zero runtime dependencies besides `obsidian`.
- Keep changes focused and include/update tests where behavior changes.

## Development setup

```bash
npm install
npm run dev          # esbuild watch
npm run typecheck    # tsc --noEmit
npm test             # Vitest unit tests
npm run build        # typecheck + production build (main.js)
npx playwright install chromium
npm run e2e          # Playwright (mockup + real CSS fixtures, desktop + Pixel 9)
```

## Code layout

- Pure logic belongs in modules without Obsidian UI dependencies (`core.ts`, `pipeline.ts`, `guardians.ts`, `handoff.ts`, `docx.ts`, `templates.ts`, `draft.ts`, etc.) and should be unit-tested.
- UI code lives in `view.ts`, `handoffView.ts`, and `settings.ts`. Prefer small helpers and avoid duplicating business logic in the UI.
- `mockup/panel.html` + `mockup/app.js` is a standalone demo for UI iteration and Playwright E2E; keep it in sync with UX changes in the real plugin.
- Settings changes need a migration-safe `mergeSettings` default; never write API keys to `data.json` (use `SecretStorage` via the plugin).
- Network calls must respect `assertSecureEndpoint` and be disclosed in [PRIVACY.md](PRIVACY.md) / README.

## Privacy checklist for PRs

- [ ] Does the change send any new data over the network? If yes, update PRIVACY.md, README, and SECURITY.md and explain why.
- [ ] Does it store new data locally? Document where and how it is deleted.
- [ ] Does it touch clipboard, files outside the vault, or external apps? Disclose it.
- [ ] Are all tests/fixtures using synthetic data only?
- [ ] Do unit tests, typecheck, build, and E2E pass?

## Releasing (maintainers)

1. Update `manifest.json`, `package.json`, `package-lock.json`, `versions.json`, `CHANGELOG.md`, and README version references.
2. `npm run build`, `npm test`, `npm run e2e`; commit.
3. Tag `x.y.z` (must match `manifest.json`), push tag.
4. Wait for the release workflow; publish the draft GitHub release with `main.js`, `manifest.json`, and `styles.css`.
