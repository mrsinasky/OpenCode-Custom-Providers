# OpenCode custom providers

A desktop GUI plugin for [OpenCode Desktop](https://opencode.ai) (2.6+) that adds, edits
and deletes **OpenAI-compatible providers** without hand-editing `opencode.json`.
It adds a **Settings → Custom providers** page (and a `Custom providers: manage` palette
command) where you can point OpenCode at any OpenAI-compatible, OpenAI Responses or
Anthropic-compatible endpoint, fetch its models and choose which ones show up in the
model picker.

The plugin UI is bilingual: English and Farsi. It follows OpenCode's own Preferences
styling (native settings rows, typography and theme tokens) in both light and dark themes.

<p align="center">
  <img src="docs/screenshot.png" alt="The Custom providers settings page" width="640">
</p>

## Features

- A **Settings → Custom providers** page plus a palette command — no manual config editing
- Provider **name, ID, base URL, API key** and API compatibility
  (OpenAI chat, OpenAI Responses, Anthropic)
- **Fetches models** from the provider's `/models` endpoint (with fallbacks for the usual
  endpoint variants) and keeps the metadata it returns: context/output limits, tools,
  vision, reasoning and pricing
- Model **search**, select all / clear, non-chat filter, manual model IDs, and
  **per-model context/output limits**
- Edit, rename and delete providers; renaming keeps the stored API key and the
  enabled/disabled state
- **Enable/disable** each provider with a switch; disabled providers are left out of
  OpenCode's model list without losing any provider configuration
- API keys are **masked** in the UI and never logged; `{env:VAR}` and `{file:...}`
  references are resolved read-only when fetching models
- Preserves your config format: `provider` (V1) stays V1, `providers` (V2) stays V2;
  existing keys, comments and unmanaged fields are kept; a `.bak` copy is written before
  every change

## Install

Requires OpenCode Desktop **2.6** or newer.

### From GitHub

```bash
opencode plugin add github:mrsinasky/OpenCode-Custom-Providers
```

Or add the spec to your global config (`~/.config/opencode/opencode.json` — on Windows:
`%USERPROFILE%\.config\opencode\opencode.json`):

```jsonc
{
  "plugins": ["github:mrsinasky/OpenCode-Custom-Providers"]
}
```

### From a local clone

```bash
git clone https://github.com/mrsinasky/OpenCode-Custom-Providers.git
cd OpenCode-Custom-Providers
npm install
```

Then point your global config at the folder:

```jsonc
{
  "plugins": ["C:\\path\\to\\OpenCode-Custom-Providers"]
}
```

On Windows use double backslashes inside JSON, e.g.
`"plugins": ["E:\\OpenCode-Custom-Providers"]`. You can also let the helper add it for you:

```bash
node script/add-plugin.cjs "%USERPROFILE%\.config\opencode\opencode.json" --backup
```

`npm install` is only needed once for the server half's `jsonc-parser` dependency.
There is no build step: the server half is loaded from `src/index.ts` and the GUI from
`plugin.toml` + `gui/` (Psychoscript) straight from disk.

Restart OpenCode Desktop after installing. The plugin adds:

- **Settings → Custom providers** — manage your providers
- **Custom providers: manage** — command palette entry

## Usage

1. Open **Settings → Custom providers** (or run **“Custom providers: manage”** from the
   command palette).
2. Press **Add provider** and fill in:
   - **Display name** — anything you like, e.g. `My gateway`.
   - **Provider ID** — identifier used as the model prefix, e.g. `mygateway`.
   - **Base URL** — the API root, usually ending in `/v1`.
   - **API key** — stored in the config. Leave it blank when editing to keep the saved
     key. `{env:VARIABLE}` references are supported.
   - **API compatibility** — OpenAI-compatible, OpenAI Responses or Anthropic-compatible.
3. Press **Fetch models**, pick the models you want, optionally adjust their
   context/output limits, then **Save**.
4. The models appear in the model picker as `providerID/modelID`.
5. Use the **switch** on a provider row to enable or disable it. Disabled rows are dimmed
   and their models disappear from OpenCode; turn the switch back on to restore them.

The **Configuration** section shows the config file in use (V1 or V2) and can copy or
reveal its path.

## What it writes

The plugin detects the config format and keeps it:

| Setting | V1 (`provider`) | V2 (`providers`) |
| --- | --- | --- |
| package | `npm` | `package` |
| endpoint / key | `options.baseURL`, `options.apiKey` | `settings.baseURL`, `settings.apiKey` |
| model limits | `limit.context`, `limit.output` | `limit.context`, `limit.output` |
| capabilities | `tool_call` only | `capabilities.tools`, `capabilities.input`, `capabilities.reasoning` |

Packages used per compatibility mode:

| Compatibility | V1 | V2 |
| --- | --- | --- |
| OpenAI-compatible | `@ai-sdk/openai-compatible` | `@opencode/ai/providers/openai-compatible` |
| OpenAI Responses | `@ai-sdk/openai-compatible` | `@opencode/ai/providers/openai-compatible/responses` |
| Anthropic-compatible | `@ai-sdk/anthropic` | `@opencode/ai/providers/anthropic-compatible` |

Notes:

- Existing keys, comments and fields the plugin does not manage are preserved.
- A `.bak` copy of the config is written before every change.
- V1 model entries only receive `name`, `limit` and `tool_call`; OpenCode 2.x rejects the
  legacy `attachment`/`reasoning` fields with a warning.
- **Enable/disable** uses OpenCode's top-level `policies` list, because the provider
  schema has no per-provider disabled flag. Disabling a provider adds

  ```json
  { "action": "provider.use", "resource": "<provider-id>", "effect": "deny" }
  ```

  and enabling it removes that entry again (removing the `policies` key when it becomes
  empty). Deleting a provider also removes its policy, and renaming a disabled provider
  moves the policy to the new ID. Provider definitions themselves are never modified by
  the switch.
- API keys are masked in the UI and never logged.

## Development

```bash
npm install
npm run typecheck                     # server half (src/)
npx tsc -p gui/tsconfig.json --noEmit # GUI half, against the host contract
```

Layout:

```
plugin.toml            plugin manifest (OpenCode 2.6+ / contract 1.23)
src/
  index.ts             server plugin: registers the RPC handlers
  config.ts            config discovery, V1/V2 read/write, enable/disable, backup, key handling
  discovery.ts         GET /models fetching and metadata normalization
  rpc.ts               RPC contract (shared by server and GUI)
  types.ts             shared types
gui/
  init.js              GUI entry: settings page, header actions, dialog, command
  page.js              Custom providers page (native settings lists/rows)
  editor.js            add/edit provider dialog
  theme.js             shared text styles
  helper.js            RPC helper and model utilities
  package.json         marks gui/ as CommonJS (root package is ESM)
  tsconfig.json        GUI typecheck config against @opencode/plugin/gui-experimental
locales/
  en.json, fa.json     English and Farsi UI strings
docs/screenshot.png    screenshot used in this README
script/add-plugin.cjs  helper to add the plugin to a local opencode.json
```

The GUI is plain JavaScript (Psychoscript) loaded by the desktop app from `gui/`;
OpenCode hot-reloads it when the files change. The server half is reloaded with
`opencode reload` (or by restarting OpenCode Desktop).

## License

MIT — see [LICENSE](LICENSE).

*By Sina Asemani*
