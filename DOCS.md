# Granite DevTools — Comprehensive Technical Documentation

> Version `0.1.0` · Standalone React Native & Granite monitoring desktop app  
> Location: `/Users/divyangdheer/Developer/granite-devtools`

---

## Table of Contents

1. [Overview & Goals](#1-overview--goals)
2. [Comparison with Reactotron & Flipper](#2-comparison-with-reactotron--flipper)
3. [System Architecture](#3-system-architecture)
4. [Monorepo Layout](#4-monorepo-layout)
5. [Wire Protocol Reference (`@granite-devtools/protocol`)](#5-wire-protocol-reference-granite-devtoolsprotocol)
6. [Client SDK Reference (`@granite-devtools/client`)](#6-client-sdk-reference-granite-devtoolsclient)
7. [Granite Adapter Reference (`@granite-devtools/granite`)](#7-granite-adapter-reference-granite-devtoolsgranite)
8. [Desktop Application (`@granite-devtools/desktop`)](#8-desktop-application-granite-devtoolsdesktop)
9. [Integrating with `gstack.mobile.react-native.v2`](#9-integrating-with-gstackmobilereact-nativev2)
10. [Security, Redaction & Production Safety](#10-security-redaction--production-safety)
11. [Device Connectivity & Troubleshooting](#11-device-connectivity--troubleshooting)
12. [Development, Build & Scripts](#12-development-build--scripts)
13. [Known Limitations & Roadmap](#13-known-limitations--roadmap)

---

## 1. Overview & Goals

**Granite DevTools** is a standalone desktop monitoring application (Electron + React + TypeScript) paired with a lightweight, zero-overhead-when-disabled React Native SDK and an optional Granite/gstack adapter.

It is designed to inspect four domains in real time:

1. **API / Network Calls** — HTTP method, status, endpoint, request/response headers & JSON bodies, TTFB/download timing breakdown, and one-click cURL export.
2. **Logs & Errors** — `console.debug/log/info/warn/error`, unhandled JS errors (`ErrorUtils`), and unhandled promise rejections, preserving **every argument** and full stack traces.
3. **Performance** — JS-thread FPS and dropped-frame sampling (`requestAnimationFrame`), API P95 latency, slow screen mounts, React `<Profiler>` render timings, and custom marks/measures.
4. **Granite-Specific Internals** — Intent Engine execution traces (with shape-only safety for sensitive actions), live reconstructed `ls` / `gs` / `ps` store trees + mutation history, and `DynamicScreen` JSON config / mount timings.

### Core Design Principles

- **Generic core, optional Granite adapter** — `@granite-devtools/client` works with any React Native app and has zero Granite dependencies.
- **Zero production footprint** — disabled by default outside `__DEV__`; returns a no-op client stub when disabled so production builds incur no interception or socket overhead.
- **Preserve security invariants** — sensitive headers, keys, tokens, and flagged Intent/store paths are automatically redacted or reduced to shape-only descriptions (matching gstack's `IntentLogger`).
- **Never stall the JS thread** — bounded FIFO ring buffer, batched WebSocket flushes, truncated body caps, and exponential-backoff reconnection.
- **Session replayability** — supports session export/import JSON for sharing and inspecting captured runs offline.

---

## 2. Comparison with Reactotron & Flipper

| Capability | Reactotron | Flipper | Granite DevTools |
| --- | --- | --- | --- |
| Standalone desktop app | Yes | Yes (deprecated/archived) | Yes (Electron + React + Vite) |
| Works with any RN app | Yes | Yes | Yes (`@granite-devtools/client`) |
| Preserves all `console.warn` args | No (drops args after 1st) | Partial | Yes (full serialized `args[]`) |
| Single-capture XHR (`fetch`/`axios`/`GNRequest`) | Yes | Plugin | Yes (with TTFB & download split) |
| One-click cURL export | Limited | Plugin | Built-in |
| Built-in JS FPS & dropped-frame chart | No | Plugin | Built-in |
| Automatic sensitive header/key redaction | Manual | Manual | Built-in (enabled by default) |
| Intent Engine step traces (shape-only) | No | No | Built-in (`@granite-devtools/granite`) |
| Live `ls`/`gs`/`ps` store tree + diffs | No | No | Built-in |
| `DynamicScreen` config & mount timing | No | No | Built-in |
| Opt-in QA/staging build flag | Custom | No | Built-in (`isEnabled`) |
| Session JSON export / import | Limited | Partial | Built-in |

---

## 3. System Architecture

### End-to-End Flow

```mermaid
flowchart LR
  subgraph RN["React Native App (gstack or any RN app)"]
    NET["XMLHttpRequest\n(fetch / axios / GNRequest)"]
    LOG["console.* + ErrorUtils\n+ unhandledrejection"]
    PERF["requestAnimationFrame\n+ mark / measure / render"]
    GR["Granite Adapter\n(IntentLogger, createStore,\nDynamicScreen, makeApiCall)"]
    SDK["@granite-devtools/client\nRingBuffer (600) + Batch (50 / 150ms)"]
    NET --> SDK
    LOG --> SDK
    PERF --> SDK
    GR --> SDK
  end

  subgraph Desktop["Electron Desktop App (@granite-devtools/desktop)"]
    WS["DevToolsCollector\nws://0.0.0.0:9091"]
    IPC["Main IPC + Preload\nwindow.graniteDevTools"]
    STORE["useDevToolsStore\nBounded Maps + Derived ls/gs/ps"]
    UI["Tabs: Network | Logs |\nPerformance | Granite"]
    WS --> IPC --> STORE --> UI
  end

  SDK -- "WebSocket JSON\n(hello + batch envelopes)" --> WS
```

### Process Boundaries

- **React Native JS Thread** — intercepts calls, applies redaction and truncation bounds, pushes envelopes to `RingBuffer`, and flushes batches on a `setInterval` timer (`150ms` default).
- **Electron Main Process** — hosts the `ws` WebSocket server (`0.0.0.0:9091`), tracks active/disconnected device sessions, runs `adb reverse`, writes to the system clipboard, and opens native save/open dialogs for session export/import.
- **Preload Script** — exposes a strict typed `window.graniteDevTools` API using `contextBridge` with `contextIsolation: true` and `nodeIntegration: false`.
- **Electron Renderer (React 19)** — subscribes to IPC streams, maintains bounded in-memory collections per tab, reconstructs live `ls`/`gs`/`ps` snapshots from mutation events, and renders the UI.

---

## 4. Monorepo Layout

```text
granite-devtools/
├── package.json                        # Root Yarn workspaces & orchestration scripts
├── tsconfig.base.json                  # Shared strict TS base config (ES2022, bundler)
├── README.md                           # Quick-start guide
├── DOCS.md                             # This comprehensive documentation
├── scripts/
│   └── build-cjs.mjs                   # Rewrites TS CJS relative imports to `.cjs`
├── packages/
│   ├── protocol/                       # @granite-devtools/protocol
│   │   ├── package.json
│   │   ├── tsconfig.json               # ESM + .d.ts build
│   │   ├── tsconfig.cjs.json           # CommonJS build
│   │   └── src/
│   │       ├── index.ts                # Barrel exports
│   │       ├── types.ts                # All envelope, wire, session & event payload types
│   │       ├── redact.ts               # Header & sensitive-key redaction utilities
│   │       ├── serialize.ts            # safeSerialize, describeShape, describeError, JSON utils
│   │       └── curl.ts                 # buildCurlCommand() generator
│   ├── client/                         # @granite-devtools/client
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── tsconfig.cjs.json
│   │   └── src/
│   │       ├── index.ts                # Public exports + re-exported protocol types
│   │       ├── types.ts                # DevToolsClient, DevToolsClientOptions, DevToolsPlugin
│   │       ├── ringBuffer.ts           # Fixed-capacity FIFO buffer
│   │       ├── transport.ts            # WebSocketTransport (batching, backoff reconnect)
│   │       ├── networkInterceptor.ts   # XMLHttpRequest patch (fetch/axios/GNRequest)
│   │       ├── consoleInterceptor.ts   # console.*, ErrorUtils, unhandledrejection patch
│   │       ├── perfMonitor.ts          # requestAnimationFrame FPS & dropped frame sampler
│   │       └── createClient.ts         # createDevToolsClient() + no-op stub
│   └── granite/                        # @granite-devtools/granite
│       ├── package.json
│       ├── tsconfig.json
│       ├── tsconfig.cjs.json
│       └── src/
│           ├── index.ts
│           └── createGraniteAdapter.ts # Intent, store (ls/gs/ps), screen config, makeApiCall wrapper
└── apps/
    └── desktop/                        # @granite-devtools/desktop
        ├── package.json                # productName: "Granite DevTools"
        ├── electron.vite.config.ts     # electron-vite main/preload/renderer config
        ├── tsconfig.node.json
        ├── tsconfig.web.json
        ├── resources/
        │   └── icon.png                # 512x512 Granite logo for Dock / window icon
        └── src/
            ├── main/
            │   ├── index.ts            # Electron lifecycle, custom app menu, icon, IPC
            │   ├── collector.ts        # WebSocketServer & ConnectedSession registry
            │   └── adb.ts              # `adb reverse tcp:<port> tcp:<port>` helper
            ├── preload/
            │   ├── index.ts            # contextBridge API exposure
            │   └── index.d.ts          # Global Window.graniteDevTools type
            └── renderer/
                ├── index.html          # Favicon + root mount
                └── src/
                    ├── main.tsx        # React 19 root render
                    ├── vite-env.d.ts   # Vite client & PNG asset types
                    ├── styles.css      # Complete dark theme & layout stylesheet
                    ├── App.tsx         # Shell, nav tabs, keyboard shortcuts, toast/actions
                    ├── assets/
                    │   └── granite-logo.png
                    ├── store/
                    │   └── useDevToolsStore.ts  # State, ingestion, filtering, store reconstruction
                    ├── utils/
                    │   └── format.ts   # Time, duration, bytes, URL split, clipboard helpers
                    └── components/
                        ├── TopBar.tsx
                        ├── JsonViewer.tsx
                        ├── NetworkTab.tsx
                        ├── LogsTab.tsx
                        ├── PerformanceTab.tsx
                        └── GraniteTab.tsx
```

---

## 5. Wire Protocol Reference (`@granite-devtools/protocol`)

Constants:
- `PROTOCOL_VERSION = 1`
- `DEFAULT_PORT = 9091`
- `REDACTED_VALUE = '[REDACTED]'`

### 5.1 Wire Messages

Every message sent from the React Native client to the desktop collector is JSON matching `WireMessage`:

#### `ClientHelloMessage` (sent on every WebSocket `onopen`)

```ts
{
  kind: 'hello',
  v: 1,
  sessionId: string,
  deviceId: string,
  info: {
    appName: string,
    appVersion?: string,
    platform: 'ios' | 'android' | 'web' | 'unknown',
    osVersion?: string,
    deviceName?: string,
    isEmulator?: boolean,
    isDev: boolean,
    isGranite: boolean,
    startedAt: number,
  }
}
```

#### `ClientBatchMessage` (flushed periodically, up to 50 events per message)

```ts
{
  kind: 'batch',
  v: 1,
  sessionId: string,
  deviceId: string,
  events: DevToolsEnvelope[]
}
```

#### `DevToolsEnvelope`

```ts
{
  v: 1,
  sessionId: string,
  deviceId: string,
  seq: number,       // monotonically increasing per client session
  ts: number,        // epoch ms when emitted on device
  channel: 'session' | 'network' | 'logs' | 'perf' | 'granite',
  type: string,
  payload: unknown,
}
```

#### `ServerCommandMessage` (desktop → client hook)

```ts
{
  kind: 'command',
  command: 'ping' | 'clear' | 'setRedaction' | 'requestSnapshot',
  payload?: unknown
}
```

> `onCommand` is supported on `DevToolsClientOptions` so future desktop features (e.g., triggering a live store snapshot on demand) can send commands back to the device.

### 5.2 Event Channels & Payloads

| Channel | `type` | Key Payload Fields |
| --- | --- | --- |
| `network` | `request.start` | `requestId`, `source` (`'fetch' \| 'xhr' \| 'granite' \| 'custom'`), `method`, `url`, `headers`, `body?`, `bodySize?`, `startedAt` |
| `network` | `request.end` | `requestId`, `status`, `statusText?`, `headers`, `body?`, `bodySize?`, `durationMs`, `endedAt`, `ttfbMs?`, `isTruncated?` |
| `network` | `request.error` | `requestId`, `errorName?`, `message`, `durationMs`, `endedAt`, `isAborted?` |
| `logs` | `entry` | `level` (`debug \| log \| info \| warn \| error \| fatal`), `tag?`, `message`, `args[]`, `stack?`, `isUnhandled?` |
| `perf` | `fps.sample` | `fps`, `frameCount`, `droppedFrames`, `worstFrameMs`, `windowMs` |
| `perf` | `mark` | `name`, `detail?` |
| `perf` | `measure` | `name`, `durationMs`, `startTs`, `endTs`, `category?` (`screen \| render \| api \| intent \| startup \| custom`), `detail?` |
| `granite` | `intent.trace` | `traceId`, `intentId?`, `trigger?`, `screenRoute?`, `phase` (`start \| action.start \| action.end \| action.error \| end \| warn`), `actionType?`, `outcome?` (`ok \| error \| skipped \| blocked`), `durationMs?`, `valueShape?`, `errorSummary?`, `message?`, `meta?` |
| `granite` | `store.change` | `store` (`ls \| gs \| ps`), `operation` (`write \| merge \| snapshot`), `path`, `version`, `screenRoute?`, `isSuccess`, `reason?`, `previousShape?`, `nextShape?`, `previousValue?`, `nextValue?`, `isRedacted?` |
| `granite` | `screen.config` | `route`, `title?`, `componentCount`, `hasActionFlows`, `hasOnLoad`, `overlayCount`, `mountDurationMs?`, `config?` |

### 5.3 Protocol Utilities

| Helper | File | Purpose |
| --- | --- | --- |
| `redactHeaders(headers, opts)` | `redact.ts` | Replaces sensitive HTTP header values with `'[REDACTED]'` while keeping header keys. |
| `isSensitiveKey(key, opts)` | `redact.ts` | Checks object keys or dotted store paths against the sensitive regex and custom `sensitiveStorePaths`. |
| `redactObject(value, opts)` | `redact.ts` | Recursively redacts matching keys up to depth 8 with circular-reference protection. |
| `describeShape(value)` | `serialize.ts` | Returns shape only (e.g. `{keyRef, wrappedKey}`, `array(12)`, `string(44)`) — never the value itself. |
| `describeError(error)` | `serialize.ts` | Extracts `status \| code \| message` only so raw request bodies inside error objects never leak. |
| `safeSerialize(value, opts)` | `serialize.ts` | Bounds depth, string length, array length, and object key count; handles `Date`, `RegExp`, `Error`, `FormData`, `bigint`, `symbol`, functions, and circular refs. |
| `estimateByteSize(value)` | `serialize.ts` | Estimates payload byte size safely. |
| `tryParseJson(raw)` | `serialize.ts` | Parses string bodies starting with `{` or `[`; falls back to raw string. |
| `buildCurlCommand(entry)` | `curl.ts` | Produces a shell-escaped `curl` command omitting `content-length`. |

Default serialization limits (`serialize.ts`):
- `DEFAULT_MAX_STRING_LENGTH = 64 * 1024` (64 KB)
- `DEFAULT_MAX_DEPTH = 6`
- `DEFAULT_MAX_ARRAY_LENGTH = 200`
- `DEFAULT_MAX_OBJECT_KEYS = 120`

---

## 6. Client SDK Reference (`@granite-devtools/client`)

### 6.1 Quick Usage

```ts
import {createDevToolsClient} from '@granite-devtools/client'

export const devtools = createDevToolsClient({
  appName: 'MyApp',
  appVersion: '1.0.0',
  host: 'localhost', // use your Mac/PC LAN IP for physical devices
  port: 9091,
})

devtools.start()
```

### 6.2 `DevToolsClientOptions`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `appName` | `string` | *(required)* | App label shown in desktop device picker. |
| `appVersion` | `string` | `undefined` | Optional app version metadata. |
| `platform` | `'ios' \| 'android' \| 'web' \| 'unknown'` | auto-detected | Platform badge in desktop header. |
| `osVersion` | `string` | `undefined` | OS version string. |
| `deviceName` | `string` | random `dev-...` | Also used to derive `deviceId`. |
| `isEmulator` | `boolean` | `undefined` | Marks simulator/emulator sessions. |
| `isEnabled` | `boolean` | `Boolean(globalThis.__DEV__)` | When `false`, returns a zero-overhead no-op stub. |
| `isGranite` | `boolean` | `false` | Automatically set to `true` by `createGraniteAdapter`. |
| `host` | `string` | `'localhost'` | Desktop collector host (`localhost` works with Simulator & `adb reverse`). |
| `port` | `number` | `9091` | Desktop collector WebSocket port. |
| `maxBufferSize` | `number` | `600` | Max queued events before dropping oldest (FIFO). |
| `flushIntervalMs` | `number` | `150` | Interval for draining up to `50` events per WS frame. |
| `maxBodySize` | `number` | `65536` | Body size threshold for truncation flag. |
| `redaction` | `RedactionOptions` | `{isEnabled: true}` | Header/key redaction settings. |
| `captureNetwork` | `boolean` | `true` | Patches `XMLHttpRequest` to capture HTTP calls. |
| `captureConsole` | `boolean` | `true` | Wraps `console.debug/log/info/warn/error`. |
| `captureErrors` | `boolean` | `true` | Hooks `ErrorUtils` global handler and `unhandledrejection`. |
| `captureFps` | `boolean` | `true` | Starts `requestAnimationFrame` JS-thread FPS sampler. |
| `fpsSampleIntervalMs` | `number` | `1000` | Reporting window for FPS samples. |
| `ignoreUrls` | `Array<string \| RegExp>` | `[]` | Extra URL patterns to skip (Metro endpoints are ignored by default). |
| `onCommand` | `(command, payload?) => void` | `undefined` | Callback for `ServerCommandMessage`. |

### 6.3 `DevToolsClient` Methods

- `start()` — opens WS transport (with startup ring-buffering) and installs enabled interceptors.
- `stop()` — tears down interceptors cleanly (restores original `XMLHttpRequest` and `console` methods) and closes the socket.
- `emit(channel, type, payload)` — emits a custom envelope (used by plugins/adapters).
- `log(level, tag, ...args)` — emits a structured tagged log entry without going through `console.*`.
- `mark(name, detail?)` — records a timestamped perf mark and emits `perf/mark`.
- `measure(name, startMarkOrTs, category?, detail?)` — computes duration from a mark name or epoch timestamp and emits `perf/measure`.
- `recordRender(id, phase, actualDuration, baseDuration?)` — convenient hook for React `<Profiler onRender={...}>`.
- `setGraniteFlag(isGranite)` — toggles `SessionInfo.isGranite`.
- `use(plugin)` — installs a `DevToolsPlugin` and returns its cleanup function.
- `isConnected()` — returns `true` when the WebSocket is currently open.

### 6.4 Interceptor Details

#### Network Interceptor (`networkInterceptor.ts`)
- Patches `XMLHttpRequest.prototype.{open, setRequestHeader, send}` — on React Native, `fetch`, `axios`, and `GNRequest` all run on top of `XMLHttpRequest`, so every request is captured **exactly once** without double-reporting.
- Tracks `readyState === 2` for **TTFB** and `readyState === 4` for total duration.
- Captures `error`, `abort`, and `timeout` events distinctly.
- Automatically ignores:
  - Anything targeting the collector port (`:<port>`).
  - Metro bundler noise: `/symbolicate`, `/logs`, `/status`, `/message`, `/hot` on `localhost:8081`, `127.0.0.1:8081`, and `10.0.2.2:8081`.
  - Connectivity check: `clients3.google.com/generate_204`.

#### Console & Error Interceptor (`consoleInterceptor.ts`)
- Calls the original `console[level]` first, using a re-entrancy guard (`isEmitting`) so logging inside serializers can never cause infinite recursion.
- Preserves **all arguments** individually via `safeSerialize(..., {maxDepth: 5, redaction})`.
- Extracts `error.stack` from any `Error` instance in `args`.
- Wraps RN `ErrorUtils.setGlobalHandler` (preserving the existing handler) and emits `level: 'fatal'` or `'error'` with `isUnhandled: true`.
- Listens for `unhandledrejection` when `globalThis.addEventListener` is available.

#### FPS Monitor (`perfMonitor.ts`)
- Measures frame deltas on `requestAnimationFrame` against `TARGET_FRAME_MS = 1000 / 60`.
- Marks a frame as dropped whenever `frameDelta > TARGET_FRAME_MS * 1.5` (estimating dropped frames as `Math.max(1, Math.round(frameDelta / TARGET_FRAME_MS) - 1)`).
- Tracks `worstFrameMs` and emits one `fps.sample` per `sampleIntervalMs` (`1000ms` default), clamped to max `60` FPS.

#### Reconnect Strategy (`transport.ts`)
- Initial reconnect delay: `1000ms`, doubling on each failure (`1s → 2s → 4s → 8s` cap).
- Events emitted while disconnected stay in the FIFO `RingBuffer` (`600` max) and flush automatically upon `onopen` right after `hello`.

---

## 7. Granite Adapter Reference (`@granite-devtools/granite`)

Created with `createGraniteAdapter(client, options)`.

### 7.1 `GraniteAdapterOptions`

| Option | Default | Description |
| --- | --- | --- |
| `sensitiveStorePaths` | `[]` | Extra `RegExp[]` patterns matched against dotted store paths (`ls.*`, `gs.*`, `ps.*`). Matching entries report **shape only** (`previousShape` / `nextShape`), never raw values. |
| `includeScreenConfig` | `true` | Includes bounded serialized `DynamicScreen` config JSON alongside counts and flags. |
| `emitNetworkFromWrapper` | `false` | Keeps `wrapMakeApiCall` focused on API perf measures without duplicating XHR network entries. Set `true` only if `captureNetwork: false`. |

### 7.2 Methods

| Method | Behaviour |
| --- | --- |
| `recordIntentTrace(payload)` | Emits `granite/intent.trace`. If `durationMs` and `actionType` are set, also emits a `perf/measure` with `category: 'intent'`. |
| `recordIntentActionResult({traceId, intentId?, actionType, screenRoute?, durationMs?, result?, error?})` | Safe convenience helper: logs `describeShape(result)` on success and `describeError(error)` on error — never sends raw payloads. |
| `recordStoreChange(input)` | Emits `granite/store.change`. If `input.isSensitive` or `isSensitiveKey(input.path)` is true, sets `isRedacted: true` and strips `previousValue`/`nextValue`. |
| `recordStoreSnapshot(store, rootValue, screenRoute?)` | Emits a full `operation: 'snapshot'` event for `'ls'`, `'gs'`, or `'ps'`. |
| `recordScreenConfig(input)` | Emits `granite/screen.config` plus a `perf/measure` with `category: 'screen'` when `mountDurationMs` is present. |
| `wrapMakeApiCall(fn)` | Wraps `Networking.makeApiCall` to time API calls and emit `perf/measure` (`category: 'api'`). |

---

## 8. Desktop Application (`@granite-devtools/desktop`)

### 8.1 Main Process & IPC

| IPC Channel | Direction | Purpose |
| --- | --- | --- |
| `devtools:get-status` | Renderer → Main (`invoke`) | Returns `{isRunning, port, lanIps, connectedCount, error?}`. |
| `devtools:adb-reverse` | Renderer → Main (`invoke`) | Runs `adb reverse tcp:9091 tcp:9091` (5s timeout). |
| `devtools:copy-text` | Renderer → Main (`invoke`) | Writes text (e.g. cURL, JSON) to OS clipboard. |
| `devtools:export-session` | Renderer → Main (`invoke`) | Opens native save dialog and writes session JSON. |
| `devtools:import-session` | Renderer → Main (`invoke`) | Opens native file dialog and returns JSON content. |
| `devtools:session` | Main → Renderer (`send`) | Fires when a device connects or disconnects. |
| `devtools:events` | Main → Renderer (`send`) | Streams batched `DevToolsEnvelope[]` arrays. |
| `devtools:status` | Main → Renderer (`send`) | Pushes collector status changes (listening, error, count). |

### 8.2 Renderer Store Bounds (`useDevToolsStore.ts`)

| Collection | Max Retained | Notes |
| --- | --- | --- |
| Raw export buffer | `3,000` envelopes | Used by Export JSON |
| Network entries | `500` | Sorted by `startedAt` |
| Log entries | `1,000` | Preserves all `args[]` & `stack` |
| FPS samples | `180` | ~3 minutes at 1 sample/sec |
| Perf measures & marks | `400` each | Used for KPIs & waterfall |
| Intent traces | `600` | Grouped by `traceId` in UI |
| Store changes | `500` | Replayed to build live `ls`/`gs`/`ps` trees |

### 8.3 Inspector Tabs

1. **Network** — Search by URL/method, filter by HTTP method & status bucket (`2xx/3xx`, `4xx/5xx/Error`, `Pending`), split-pane inspector with **Response**, **Request**, **Headers**, **Timing** (Total / TTFB / Download visual bar), and **Copy as cURL**.
2. **Logs** — Search message/tag/stack, toggle level pills (`debug`, `log`, `info`, `warn`, `error`, `fatal`), crash badges for unhandled errors, collapsible argument tree, formatted stack trace, and **Copy JSON**.
3. **Performance** — KPI strip (Avg JS FPS, Min JS FPS, Dropped Frames, API P95 Latency, Slowest Measure), SVG FPS area chart with drop highlights (<48 FPS yellow, <35 FPS red), category-filterable timing waterfall (`api`, `screen`, `render`, `intent`, `custom`), and custom marks chips.
4. **Granite** — Three sub-tabs:
   - **Intent Engine**: Grouped trace cards keyed by `traceId` showing trigger, route, outcome badge, per-step duration, green shape pills, and red error summaries.
   - **Stores (`ls`/`gs`/`ps`)**: Switch between Local, Global, and Persistent stores; left pane shows live reconstructed JSON tree, right pane shows chronological before/after diffs (or `shape-only` badges for redacted paths).
   - **Dynamic Screens**: Route cards showing component/overlay counts, `actionflows`/`onLoad` badges, mount timing, and collapsible screen JSON config viewer.

### 8.4 Top Bar & Keyboard Shortcuts

- **Top bar controls**: live `ws://<LAN-IP>:9091` status pill, device session switcher (`All devices` or individual session), `adb reverse`, `Import`, `Export`, `Pause`/`Resume`, `Clear`.
- **Shortcuts**:
  - `Cmd/Ctrl + K` — Focus search input in active tab
  - `Cmd/Ctrl + L` — Clear current session events
  - `1` / `2` / `3` / `4` — Switch tabs (Network / Logs / Performance / Granite) when not typing in an input

---

## 9. Integrating with `gstack.mobile.react-native.v2`

> Not yet wired into `gstack` — kept separate so integration is explicit and reviewable.

### Step 1 — Create a single dev-gated instance

Example (`packages/core/src/devtools/index.ts`):

```ts
import {createDevToolsClient} from '@granite-devtools/client'
import {createGraniteAdapter} from '@granite-devtools/granite'

export const devtools = createDevToolsClient({
  appName: 'gstack',
  // Off by default outside __DEV__; flip explicitly for internal QA/staging builds.
  isEnabled: typeof __DEV__ !== 'undefined' && __DEV__,
  host: 'localhost', // Use your machine's LAN IP for physical devices
  port: 9091,
})

export const graniteDevTools = createGraniteAdapter(devtools, {
  sensitiveStorePaths: [/cardData/i, /wrappedKey/i, /keyRef/i, /decrypted/i],
})
```

### Step 2 — Start on app bootstrap

In `packages/mobile/src/App.tsx`:

```ts
devtools.start()
```

### Step 3 — Hook `coreNetworkingResolver.ts` (optional API latency measure)

```ts
Networking = {
  ...Networking,
  makeApiCall: graniteDevTools.wrapMakeApiCall(Networking.makeApiCall),
}
```

*(HTTP bodies/headers/statuses are already captured once via the XHR interceptor in `@granite-devtools/client`, so `emitNetworkFromWrapper` stays `false` by default.)*

### Step 4 — Hook `IntentLogger.ts`

Forward structured traces to `graniteDevTools.recordIntentTrace(...)` / `recordIntentActionResult(...)`, keeping shape-only values for sensitive actions.

### Step 5 — Hook `createStore.ts`

Inside `write()` and `merge()`, capture `previousValue` before calling `setValueAtDottedPath` / `mergeValueAtDottedPath`, then notify `graniteDevTools.recordStoreChange({store: requiredPrefix, operation, path, version, isSuccess, previousValue, nextValue})`.

### Step 6 — Hook `DynamicScreen`

When a screen mounts, measure elapsed time and call `graniteDevTools.recordScreenConfig({route, title, components, overlays, actionflows, onLoad, mountDurationMs, rawConfig})`.

---

## 10. Security, Redaction & Production Safety

1. **Disabled outside `__DEV__` by default**: `createDevToolsClient` returns a no-op stub with empty arrow functions whenever `isEnabled` is falsy — no sockets opened, no prototypes patched, no memory allocated.
2. **Default redacted HTTP headers** (`redact.ts`):
   - `authorization`, `proxy-authorization`, `cookie`, `set-cookie`, `x-api-key`, `x-auth-token`, `x-csrf-token`, `x-access-token`
3. **Default sensitive key pattern** (`redact.ts`):
   - `/(password|passwd|secret|token|api[-_]?key|pan|cvv|cvc|pin|card[-_]?number|ssn|wrapped[-_]?key|private[-_]?key|key[-_]?ref)/i`
4. **Shape-only invariant**: Matches gstack's `IntentLogger` so sensitive Intent action results (`crypto.*`, decrypted card data) and redacted store paths only transmit type/key shapes (e.g. `{keyRef, wrappedKey}`, `string(44)`).
5. **Electron hardening**: `contextIsolation: true`, `nodeIntegration: false`, typed `contextBridge` API only.
6. **Remember before shipping gstack**: Do not leave `link:` paths in committed `package.json` files (per gstack's `coding-guidelines.md`).

---

## 11. Device Connectivity & Troubleshooting

| Target | Host Setting | Extra Setup |
| --- | --- | --- |
| **iOS Simulator** | `'localhost'` | None (shares Mac loopback) |
| **Android Emulator** | `'localhost'` | Click **adb reverse** in TopBar (or run `adb reverse tcp:9091 tcp:9091`) |
| **Physical Android (USB)** | `'localhost'` | Click **adb reverse** in TopBar |
| **Physical iOS / Android (Wi-Fi)** | Mac/PC LAN IP shown in TopBar pill | Same Wi-Fi network; allow port `9091` in firewall |

### Common Issues

- **Top-left macOS menu bar says `Electron` in dev mode**: Expected when running via `electron-vite dev` — macOS reads `CFBundleName` from `node_modules/electron/dist/Electron.app/Contents/Info.plist`. All custom window titles, About panel, menu items, and Dock icon show **Granite DevTools**, and a packaged `.app`/`.dmg` build displays **Granite DevTools** everywhere.
- **No events arriving from Android emulator**: Verify `adb devices` lists your emulator, then click **adb reverse** in the top bar (or run `adb reverse tcp:9091 tcp:9091`).
- **Port `9091` already in use**: Close any previous `granite-devtools` instance. The status pill displays the bind error message directly if the server fails to start.
- **Duplicate API entries**: Ensure `emitNetworkFromWrapper` stays `false` when `captureNetwork: true` (the defaults).

---

## 12. Development, Build & Scripts

Run from `/Users/divyangdheer/Developer/granite-devtools`:

| Command | Description |
| --- | --- |
| `yarn install` | Installs dependencies across all workspaces |
| `yarn build:packages` | Compiles `protocol`, `client`, and `granite` (ESM, `.d.ts`, and CJS via `scripts/build-cjs.mjs`) |
| `yarn build:desktop` | Builds Electron main, preload, and renderer bundles with `electron-vite` |
| `yarn build` | Runs `build:packages` then `build:desktop` |
| `yarn dist:mac` | Builds packages + macOS `.dmg` & `.zip` into `apps/desktop/release/` |
| `yarn dist:win` | Builds packages + Windows NSIS `.exe` installer |
| `yarn dist:linux` | Builds packages + Linux `.AppImage` |
| `yarn dev` | Rebuilds packages and launches Electron in hot-reload dev mode |
| `yarn start` | Previews the production `out/` build via `electron-vite preview` |
| `yarn typecheck` | Strict `tsc --noEmit` across all 4 workspaces |
| `yarn clean` | Removes all `dist/` and `out/` artifacts |

### Why `scripts/build-cjs.mjs` exists

The three library packages emit both ESM (`.js` + `.d.ts`) for bundlers like Metro/Vite and CommonJS (`.cjs`) for Node/Jest compatibility. TypeScript's CJS emit outputs `require("./file")`, so `scripts/build-cjs.mjs` rewrites relative requires to `.cjs` cleanly without shell-quoting issues.

---

## 13. Known Limitations & Roadmap

- **Packaging**: Add `electron-builder` to produce distributable `Granite DevTools.app` / `.dmg` (macOS), `.exe` / `.nsis` (Windows), and `.AppImage` (Linux) builds.
- **WebSocket stream inspector**: Add capture hook for `socketResolver.ts` (`GNSocket`) messages alongside HTTP.
- **Request replay & diffing**: Add one-click replay from the Network tab and side-by-side response diffing.
- **Live store snapshot button**: Wire the existing `requestSnapshot` `ServerCommandMessage` so the desktop UI can pull current `ls`/`gs`/`ps` trees on demand.
- **Remote QA session upload**: Optional backend uploader for opt-in QA/staging builds so testers can share sessions without USB/LAN access.
- **gstack integration**: Wire the 4 hook points in `gstack.mobile.react-native.v2` behind `__DEV__` (and optional QA flag).
- **Custom port configuration**: Expose collector port setting in the desktop UI + `env` override.
