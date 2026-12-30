# Providers and models

Evolución AI talks to any **OpenAI-compatible** chat completions endpoint via Obsidian `requestUrl`. No runtime SDKs or plugin servers are involved.

## Presets

| Provider | Base URL | Key | Notes |
| --- | --- | --- | --- |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | Google AI Studio API key | Needs a vision model to read photos; quota not exposed via API, local usage is tracked. |
| OpenAI | `https://api.openai.com/v1` | OpenAI API key | Use a vision-capable model for photos. |
| OpenRouter | `https://openrouter.ai/api/v1` | OpenRouter key | Lists models with context/vision/price; **Check balance** queries credit. |
| Local Ollama | `http://localhost:11434/v1` (or LAN IP) | none | Runs on your computer/network; slower and slower timeout (10 min); no per-token cost. |
| Custom | Any `https://` OpenAI-compatible endpoint | optional | HTTP allowed only for localhost/LAN; see security below. |

Each provider keeps its own URL, model, and API key in memory/settings; switching providers restores its values. API keys live in **Obsidian SecretStorage** (`evolucion-ai-key-<provider>`), never in `data.json`.

## Model selection

- **Refresh models** calls the provider's model list:
  - Gemini: `/v1beta/models` (context window, output limit, vision where available);
  - OpenRouter: `/api/v1/models` + `/api/v1/key` for balance;
  - Ollama: `/api/tags` + `/api/show` (context, vision);
  - Generic OpenAI-compatible: `/models`.
- **Model (editable)** lets you type any model id (e.g. a newly released model or an exact Ollama tag shown by `ollama list`).
- A model with **vision** is required to process attached photos. If the selected model doesn't support images, the token chip warns “this model does not read photos”.
- **Temperature** 0 keeps output closest to the source text.
- **Daily token budget** is a local counter/reminder (0 = off); usage resets each local day. It uses token counts reported by the provider.

## Ollama setup (local and LAN)

1. Install Ollama and pull a vision model:
   - `ollama pull medgemma2:e4b` — about 7 GB, needs 8–12 GB RAM;
   - `ollama pull medgemma2:26b` — about 18 GB, needs 24 GB+ RAM;
   - other vision models may work if they accept OpenAI-style image content.
2. Increase context length in Ollama settings (16K+) or start with `OLLAMA_CONTEXT_LENGTH=16384 ollama serve`; default 4K can truncate long notes.
3. For access from a phone on the same Wi-Fi: start Ollama with `OLLAMA_HOST=0.0.0.0 ollama serve`, then set base URL `http://<LAN-IP>:11434/v1` on the phone. Windows/macOS firewalls must allow the port.
4. Select **Ollama local**, click **Refresh models**, pick the model, and **Test connection**.

## Endpoint security

`assertSecureEndpoint` runs before chat, model listing, and quota requests:

- `https://` — allowed.
- `http://` — allowed only for `localhost`, `127.x`, `::1`, `.local`, private IPv4 ranges (`10.x`, `192.168.x`, `172.16–31.x`), or the single-label hostname `ollama`.
- Everything else (including `http://` remote hosts, `ftp://`, malformed URLs) is rejected with a clear error before any request is sent.

Ollama detection checks hostname/port strictly; a public hostname containing the word “ollama” is not treated as local.

## Errors and quotas

- **401/403 or 400 invalid key** → check the API key in Settings.
- **404** → check the base URL and model name.
- **429** → rate limit/quota exhausted; wait or check your provider plan.
- **Timeout** → cloud providers time out after 2 minutes; local Ollama after 10 minutes. Local timeouts can mean the model is loading or lacks context.
- **Response not JSON** → the model/provider returned a non-JSON body; raw output is shown under “Respuesta original del modelo”.
- **Model returned no text** → try another model.
- OpenRouter balance errors → use **Check balance** in Settings after entering a valid key.

## Adding a provider

For a custom OpenAI-compatible server, select **Personalizado / Custom** and enter its https URL. If the server uses a different request/response shape, add a preset in `src/core.ts` (`PROVIDER_PRESETS`), update `src/ai.ts` for catalog/quota specifics, add tests in `tests/ai.test.ts`, and document it here and in `PRIVACY.md`.
