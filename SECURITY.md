# Security Policy — Evolución AI

## Supported versions

Security fixes are provided for the latest published **1.x** release.

## Reporting a vulnerability

Please **do not open a public issue** for vulnerabilities or any report containing patient data or API keys.

- Use GitHub private vulnerability reporting: https://github.com/sanchezmartin093-code/evolucion-ai/security/advisories/new
- Include the plugin version, Obsidian version, platform, steps to reproduce, and impact. Use synthetic data only.

We aim to acknowledge reports within a few days and will coordinate a fix and disclosure.

## Security model and hardening

- **API keys** are stored in Obsidian **SecretStorage** (requires Obsidian 1.11.4+) and are not written to `data.json`. Legacy keys are migrated and removed from `data.json`.
- **Remote endpoints** must use `https://`; plain `http://` is accepted only for localhost, private LAN addresses, `.local` hosts, or an `ollama` local hostname. This prevents sending clinical data unencrypted to a remote host. The first clinical send to a remote host also requires explicit consent in a modal naming that host (remembered per host in `remoteConsentHost`).
- **No telemetry, analytics, ads, self-update, remote code loading, `eval`, or `new Function`.**
- **No Node.js/Electron APIs** are used; the plugin is mobile-compatible.
- **Network requests** use Obsidian `requestUrl` only to the configured provider or fixed provider endpoints listed in [PRIVACY.md](PRIVACY.md).
- **Data is sent only on explicit user actions** (process/generate/test connection/refresh models, or OpenRouter balance query).
- **Guardians** warn about output not grounded in the pasted text, but this is a safety aid, not a guarantee.
- **Report data**: never include real patient data, vault content, or API keys in issues/PRs.
