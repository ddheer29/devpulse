# DevPulse

## Graphify

The local code graph is in `graphify-out/`. Open [the interactive graph](./graphify-out/graph.html) or read the [architecture report](./graphify-out/GRAPH_REPORT.md).

To set up the CLI on a new machine, run the following from the project root.

```bash
python3 -m venv .graphify-venv
.graphify-venv/bin/python -m pip install graphifyy==0.9.105
```

Query or refresh the graph with the local executable.

```bash
.graphify-venv/bin/graphify query "How does the client connect to the collector?"
.graphify-venv/bin/graphify update .
```

The initial graph covers code and was generated locally without an API key. Codex project guidance is in `AGENTS.md`.

A standalone desktop monitoring tool for React Native apps (inspired by Reactotron & Flipper), built for **any React Native app** first while keeping the core SDK generic for any React Native app.

> For team onboarding & step-by-step installation, see **[SETUP.md](./SETUP.md)**.  
> For full architecture, wire protocol reference, SDK/adapter APIs, host app hook points, security rules, and troubleshooting, see **[DOCS.md](./DOCS.md)**.  
> For bugs, root causes, and fixes encountered during development, see **[ISSUES.md](./ISSUES.md)**.

## Features (v1)

- **API / Network Inspector** — captures `fetch`, `XMLHttpRequest`, and optional `coreNetworkingResolver` hooks with method/status/search filters, duration & timing breakdown, headers, request/response bodies, and one-click **cURL export**.
- **Logs & Error Console** — captures `console.log/info/warn/error/debug`, unhandled JS errors, and promise rejections while preserving **all arguments** (no dropped `console.warn` args!) and stack traces.
- **Performance Monitor** — live JS FPS / frame-drop chart, stall detection, custom marks/measures, screen transition timings, slow React render captures, and API latency distribution.
- **App Inspector** — Intent Engine step traces (preserving shape-only safety for sensitive actions), live `ls` / `gs` / `ps` store state & diff viewer, and `DynamicScreen` config / mount timings.
- **Safety First** — disabled outside `__DEV__` unless explicitly opted in for QA/staging builds; automatic header redaction (`Authorization`, `Cookie`, tokens, passwords) and shape-only serialization helpers.

## Monorepo Layout

```text
devpulse/
├── packages/
│   ├── protocol/   # Shared event types, redaction, shape descriptor, cURL builder
│   ├── client/     # Generic React Native SDK (WS transport, ring buffer, interceptors)
│   └── adapter/    # App Adapter adapter (Intent, stores, networking, screens)
└── apps/
    └── desktop/    # Electron + React + Vite + TypeScript viewer + WS collector
```

## Quick Start

```bash
cd devpulse
yarn install
yarn build:packages
yarn dev
```

On Android emulator/device, forward the WebSocket collector port:

```bash
adb reverse tcp:9091 tcp:9091
```

(There is also a one-click `adb reverse` button inside the desktop app header.)

## Connecting a React Native App

```ts
import {createDevToolsClient} from '@devpulse-tools/client'

// Off by default outside __DEV__; pass `isEnabled: true` explicitly for QA/staging builds.
export const devtools = createDevToolsClient({
  appName: 'MyApp',
  host: 'localhost', // or your machine's LAN IP for physical devices
  port: 9091,
})

devtools.start()
```

## Connecting any React Native app (Optional Adapter)

```ts
import {createDevToolsClient} from '@devpulse-tools/client'
import {createAppAdapter} from '@devpulse-tools/adapter'

export const devtools = createDevToolsClient({
  appName: 'host app',
  isEnabled: __DEV__, // or __DEV__ || Config.ENABLE_DEVTOOLS === 'true'
})

export const devPulse = createAppAdapter(devtools)
devtools.start()
```

Hook points in `host app`:
1. **`packages/resolver/src/coreNetworkingResolver.ts`** — wrap `makeApiCall` with `devPulse.wrapMakeApiCall(Networking.makeApiCall)`.
2. **`packages/core/src/intent/IntentLogger.ts`** — forward trace entries via `devPulse.recordIntentTrace(...)`.
3. **`packages/core/src/store/createStore.ts`** — call `devPulse.recordStoreChange(...)` on `write`/`merge`.
4. **`DynamicScreen`** — call `devPulse.recordScreenConfig(...)` on mount/focus.

## Sharing / Packaging for Your Team

Build distributable desktop installers with `electron-builder`:

```bash
yarn dist:mac    # macOS .dmg + .zip (apps/desktop/release/)
yarn dist:win    # Windows NSIS .exe (build on Windows/CI)
yarn dist:linux  # Linux .AppImage (build on Linux/CI)
```

> **macOS unsigned build note:** Because local builds are unsigned (`identity: null`), teammates opening the app for the first time can either **Right-click → Open** or run:
> ```bash
> xattr -cr "/Applications/DevPulse.app"
> ```

## Keyboard Shortcuts

- `Cmd/Ctrl + K` — focus search in active tab
- `Cmd/Ctrl + L` — clear current tab entries
- `1`–`4` — switch tabs (Network, Logs, Performance, Inspector)
