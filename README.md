<div align="center">

<img src="./apps/desktop/src/renderer/src/assets/devpulse-icon.svg" alt="DevPulse" width="96" height="96" />

# DevPulse

**A standalone desktop monitoring tool for React Native apps.**

Inspect **API calls**, **logs & errors**, **live JS performance**, **state stores**, and **action traces** from iOS Simulator, Android Emulator, and physical devices — with zero production overhead.

[![@devpulse-tools/client](https://img.shields.io/npm/v/@devpulse-tools/client.svg?style=flat-square&label=client)](https://www.npmjs.com/package/@devpulse-tools/client)
[![@devpulse-tools/adapter](https://img.shields.io/npm/v/@devpulse-tools/adapter.svg?style=flat-square&label=adapter)](https://www.npmjs.com/package/@devpulse-tools/adapter)
[![@devpulse-tools/protocol](https://img.shields.io/npm/v/@devpulse-tools/protocol.svg?style=flat-square&label=protocol)](https://www.npmjs.com/package/@devpulse-tools/protocol)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](./LICENSE)
[![Platforms](https://img.shields.io/badge/platform-iOS%20%7C%20Android-lightgrey?style=flat-square)](#device-connection-guide)

[Features](#features) • [Desktop App](#1-install-the-desktop-app) • [Quick Start](#2-connect-a-simple-react-native-project) • [Usage](#usage) • [API Reference](#api-reference) • [Troubleshooting](#troubleshooting) • [Docs](#documentation)

</div>

---

## Features

- **API / Network Inspector** — Captures `fetch`, `axios`, and `XMLHttpRequest` once (no double reporting) with method/status/search filters, TTFB & download timing breakdown, headers, request/response bodies, and one-click **cURL export**.
- **Logs & Error Console** — Captures `console.debug/log/info/warn/error`, unhandled JS errors (`ErrorUtils`), and promise rejections while preserving **all arguments** (no dropped `console.warn` args) and stack traces.
- **Performance Monitor** — Live JS-thread FPS & dropped-frame chart, API P95 latency, custom marks/measures, screen mount timings, and React `<Profiler>` render captures.
- **App Inspector *(optional)*** — Via `@devpulse-tools/adapter`: action flow / Intent Engine traces (with shape-only safety), live `ls` / `gs` / `ps` store trees & diffs, and `DynamicScreen` config / mount timings.
- **Safety First** — Disabled by default outside `__DEV__` (zero sockets, zero patched prototypes, zero overhead in release builds). Automatic header redaction (`Authorization`, `Cookie`, `x-api-key`, tokens) and sensitive-key masking enabled out of the box.
- **Session Export / Import** — Save and share captured `.json` debugging sessions with teammates.

---

## Prerequisites

- **React Native** app (iOS and/or Android) — no native Pod or Gradle changes required
- **Node.js** with Yarn or npm
- **DevPulse Desktop App** listening on port `9091`
- *(Optional)* [`react-native-device-info`](https://github.com/react-native-device-info/react-native-device-info) to show real device model names

---

## 1. Install the Desktop App

### macOS (Apple Silicon — M1 / M2 / M3 / M4)

1. Download **`DevPulse-0.1.0-arm64.dmg`** (or build it with `yarn dist:mac` — see [Development & Packaging](#development--packaging)).
2. Open the DMG and drag **DevPulse** into **Applications**.
3. First launch only (local team builds are unsigned):
   - **Right-click DevPulse** in Applications → **Open** → confirm **Open**, **or**
   - Run in Terminal:
     ```bash
     xattr -cr "/Applications/DevPulse.app"
     ```
4. Launch **DevPulse**. You should see a green pill in the top bar:
   ```text
   ws://<YOUR-LAN-IP>:9091
   ```

### Build from Source (Intel Mac / Windows / Linux)

```bash
git clone https://github.com/ddheer29/devpulse.git
cd devpulse
yarn install
yarn build:packages

# Run in dev mode
yarn dev

# Or build distributable installers
yarn workspace @devpulse-tools/desktop electron-builder --mac --x64   # Intel Mac
yarn dist:win                                                          # Windows (.exe)
yarn dist:linux                                                        # Linux (.AppImage)
```

---

## 2. Connect a Simple React Native Project

### Step 1 — Install the SDK

Install `@devpulse-tools/client` as a dev dependency:

```bash
# Yarn
yarn add -D @devpulse-tools/client

# npm
npm install --save-dev @devpulse-tools/client
```

> **Optional:** Only install `@devpulse-tools/adapter` if you want to trace action flows, store diffs, or screen configs:
> ```bash
> yarn add -D @devpulse-tools/adapter
> ```

### Step 2 — Create `DevPulseConfig.js`

Create `DevPulseConfig.js` next to `index.js` at the root of your React Native project:

```javascript
import {NativeModules, Platform} from 'react-native'
import {createDevToolsClient} from '@devpulse-tools/client'

// Auto-detects Metro host so Simulator uses `localhost` and physical phones use your LAN IP.
const resolvePackagerHost = () => {
  const scriptURL = NativeModules.SourceCode?.scriptURL
  if (typeof scriptURL === 'string') {
    const match = scriptURL.match(/^https?:\/\/([^:/?#]+)/i)
    if (match && match[1]) return match[1]
  }
  return 'localhost'
}

const resolveDeviceName = () => {
  try {
    const DeviceInfo = require('react-native-device-info')
    const model = DeviceInfo.getModel?.() ?? DeviceInfo.default?.getModel?.()
    if (model) return model
  } catch {
    // Optional dependency not installed
  }
  return Platform.OS === 'ios' ? 'iOS Device' : 'Android Device'
}

export const devtools = createDevToolsClient({
  appName: 'MyApp',
  deviceName: resolveDeviceName(),
  platform: Platform.OS,
  osVersion: String(Platform.Version ?? ''),
  host: resolvePackagerHost(),
  port: 9091,
  // Disabled outside __DEV__ by default. Pass `isEnabled: true` explicitly only for opt-in QA builds.
  ignoreUrls: [/:8081\/(symbolicate|logs|status|message|hot)/i],
})

devtools.start()
```

### Step 3 — Load It in `index.js` (Dev Only)

Require `DevPulseConfig.js` inside `if (__DEV__)` **before** registering your app component:

```javascript
import {AppRegistry} from 'react-native'
import App from './App'
import {name as appName} from './app.json'

if (__DEV__) {
  require('./DevPulseConfig')
}

AppRegistry.registerComponent(appName, () => App)
```

> **Important:** Keep `require('./DevPulseConfig')` strictly inside `if (__DEV__)` so dev tooling never runs in production builds.

### Step 4 — Run and Verify

1. Open **DevPulse** desktop app (confirm the green `ws://<IP>:9091` pill).
2. If using **Android Emulator** or a **USB Android device**, click **`adb reverse`** in the DevPulse top bar (or run `adb reverse tcp:9091 tcp:9091`).
3. Start Metro with a clean cache:
   ```bash
   yarn start --reset-cache
   ```
4. Launch your app (`yarn ios` / `yarn android`).
5. Your device will appear in the top bar selector (`● MyApp · ...`).

---

## Device Connection Guide

| Device | Host used | Extra step |
| --- | --- | --- |
| **iOS Simulator** | `localhost` (auto) | None |
| **Physical iPhone** | Computer's LAN IP (auto from Metro) | Same Wi-Fi; allow port `9091` if macOS Firewall prompts |
| **Android Emulator** | `localhost` (auto) | Click **`adb reverse`** in DevPulse header (or run `adb reverse tcp:9091 tcp:9091`) |
| **Physical Android (USB)** | `localhost` (auto) | Click **`adb reverse`** in DevPulse header |
| **Physical Android (Wi-Fi)** | Computer's LAN IP (auto from Metro) | Same Wi-Fi; allow port `9091` in firewall |

---

## Usage

Once connected, `fetch`, `axios`, `XMLHttpRequest`, `console.*`, unhandled errors, and JS FPS are captured **automatically**.

### Structured Logs

```typescript
import {devtools} from './DevPulseConfig'

devtools.log('info', 'Auth', 'User signed in', {userId: 42})
```

### Performance Marks & Measures

```typescript
import {devtools} from './DevPulseConfig'

// Measure using a named mark
devtools.mark('checkout:start')
await submitOrder()
devtools.measure('checkout:total', 'checkout:start', 'custom', {items: 3})

// Or measure from a timestamp
const startedAt = Date.now()
await loadProfile()
devtools.measure('profile:load', startedAt, 'api')
```

### React `<Profiler>` Render Timings

```tsx
import React, {Profiler} from 'react'
import {devtools} from './DevPulseConfig'

<Profiler
  id="HomeScreen"
  onRender={(id, phase, actualDuration, baseDuration) => {
    devtools.recordRender(id, phase, actualDuration, baseDuration)
  }}>
  <HomeScreen />
</Profiler>
```

### Optional App Adapter (`@devpulse-tools/adapter`)

Use `@devpulse-tools/adapter` if you want action flow / Intent traces, live `ls` / `gs` / `ps` store diffs, screen config inspection, or `makeApiCall` timing wrappers:

```javascript
import {createDevToolsClient} from '@devpulse-tools/client'
import {createAppAdapter} from '@devpulse-tools/adapter'

export const devtools = createDevToolsClient({
  appName: 'MyApp',
  isEnabled: __DEV__, // or __DEV__ || Config.ENABLE_DEVTOOLS === 'true'
  host: resolvePackagerHost(),
  port: 9091,
})

export const devPulse = createAppAdapter(devtools, {
  sensitiveStorePaths: [/cardData/i, /wrappedKey/i, /keyRef/i, /decrypted/i],
})

globalThis.__DEVPULSE_ADAPTER__ = devPulse
devtools.start()
```

Keep calls optional-chained so production code stays a safe no-op when disabled:

```typescript
const adapter = (globalThis as any).__DEVPULSE_ADAPTER__

// 1. Wrap API helper for perf measures (without duplicating XHR network rows)
const trackedMakeApiCall = adapter
  ? adapter.wrapMakeApiCall(Networking.makeApiCall)
  : Networking.makeApiCall

// 2. Record Intent / action traces
adapter?.recordIntentTrace?.({
  traceId: `intent-${Date.now().toString(36)}`,
  phase: 'action.end',
  outcome: 'ok',
  message: 'Action finished',
})

// 3. Record store mutations (paths matching sensitiveStorePaths send shape only)
adapter?.recordStoreChange?.({
  store: 'ls',
  operation: 'write',
  path: 'ls.user.name',
  version: 1,
  isSuccess: true,
  previousValue: 'Guest',
  nextValue: 'Alex',
})

// 4. Record DynamicScreen config & mount duration
adapter?.recordScreenConfig?.({
  route: 'HomeScreen',
  title: 'Home',
  mountDurationMs: 42,
})
```

---

## API Reference

### `createDevToolsClient(options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `appName` | `string` | *(required)* | App label shown in the desktop device picker. |
| `appVersion` | `string` | `undefined` | Optional app version metadata. |
| `platform` | `'ios' \| 'android' \| 'web' \| 'unknown'` | auto-detected | Platform badge in the desktop header. |
| `osVersion` | `string` | `undefined` | Device OS version string. |
| `deviceName` | `string` | random `dev-...` | Display name (also used to derive `deviceId`). |
| `isEmulator` | `boolean` | `undefined` | Marks simulator/emulator sessions. |
| `isEnabled` | `boolean` | `Boolean(globalThis.__DEV__)` | When `false`, returns a zero-overhead no-op stub. |
| `host` | `string` | `'localhost'` | Desktop collector host (`localhost` for Simulator / `adb reverse`, LAN IP for Wi-Fi). |
| `port` | `number` | `9091` | Desktop collector WebSocket port. |
| `maxBufferSize` | `number` | `600` | Max queued events before dropping oldest (FIFO). |
| `flushIntervalMs` | `number` | `150` | Flush interval for draining up to `50` events per WS frame. |
| `maxBodySize` | `number` | `65536` | Body size threshold for truncation. |
| `redaction` | `RedactionOptions` | `{isEnabled: true}` | Header and sensitive-key redaction configuration. |
| `captureNetwork` | `boolean` | `true` | Patches `XMLHttpRequest` to capture HTTP requests. |
| `captureConsole` | `boolean` | `true` | Wraps `console.debug/log/info/warn/error`. |
| `captureErrors` | `boolean` | `true` | Hooks `ErrorUtils` and `unhandledrejection`. |
| `captureFps` | `boolean` | `true` | Starts `requestAnimationFrame` JS-thread FPS sampling. |
| `fpsSampleIntervalMs` | `number` | `1000` | Reporting interval for FPS samples. |
| `ignoreUrls` | `Array<string \| RegExp>` | `[]` | Extra URL patterns to skip (Metro endpoints are ignored by default). |
| `onCommand` | `(command, payload?) => void` | `undefined` | Callback for `ServerCommandMessage` from desktop. |

### `DevToolsClient` Methods

| Method | Description |
| --- | --- |
| `start()` | Opens WebSocket transport and installs enabled interceptors. |
| `stop()` | Restores patched globals and closes the WebSocket. |
| `emit(channel, type, payload)` | Emits a custom event envelope. |
| `log(level, tag, ...args)` | Emits a structured tagged log entry without going through `console.*`. |
| `mark(name, detail?)` | Records a timestamped performance mark. |
| `measure(name, startMarkOrTs, category?, detail?)` | Computes duration and emits a `perf/measure` event. |
| `recordRender(id, phase, actualDuration, baseDuration?)` | Records a React `<Profiler>` commit timing. |
| `setAdapterFlag(hasAdapter)` | Toggles `SessionInfo.hasAdapter`. |
| `use(plugin)` | Installs a `DevToolsPlugin` and returns its cleanup function. |
| `isConnected()` | Returns `true` when the WebSocket is open. |

### `createAppAdapter(client, options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `sensitiveStorePaths` | `RegExp[]` | `[]` | Dotted store paths reported by **shape only** (never raw values). |
| `includeScreenConfig` | `boolean` | `true` | Includes bounded serialized screen config JSON. |
| `emitNetworkFromWrapper` | `boolean` | `false` | Keeps `wrapMakeApiCall` perf-only so XHR isn't double-reported. |

---

## Keyboard Shortcuts & Controls

- **`Cmd/Ctrl + K`** — Focus search in active tab
- **`Cmd/Ctrl + L`** — Clear events (and prune disconnected devices)
- **`1`–`4`** — Switch tabs (`Network`, `Logs`, `Performance`, `Inspector`)
- **Pause / Resume** — Freeze live stream while inspecting a request
- **Export / Import** — Save or load a captured `.json` session

---

## Security & Redaction

- **Off in production by default** — returns a no-op client stub when `isEnabled` is falsy.
- **Redacted HTTP headers** — `authorization`, `proxy-authorization`, `cookie`, `set-cookie`, `x-api-key`, `x-auth-token`, `x-csrf-token`, `x-access-token`.
- **Redacted sensitive keys** — `password`, `passwd`, `secret`, `token`, `api[-_]?key`, `pan`, `cvv`, `cvc`, `pin`, `card[-_]?number`, `ssn`, `wrapped[-_]?key`, `private[-_]?key`, `key[-_]?ref`.
- **Shape-only reporting** — sensitive store paths and `recordIntentActionResult` transmit structural shapes (e.g., `{keyRef, wrappedKey}`, `string(44)`) instead of raw secrets.

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `Unable to resolve module @devpulse-tools/client` (or `adapter`) | Install the package (`yarn add -D @devpulse-tools/client`) and restart Metro with `yarn start --reset-cache`. |
| `ENOENT: ... granite-devtools/packages/adapter/dist/index.js` | Remove any stale local `extraNodeModules` / `watchFolders` overrides in `metro.config.js` and run `yarn start --reset-cache`. |
| Device stays at `All devices (0)` | Confirm DevPulse Desktop shows green `ws://...:9091`. On Android, click **`adb reverse`**. On physical devices, verify same Wi-Fi and port `9091` is open. |
| Physical iPhone can't connect | Ensure `Info.plist` has `NSAllowsLocalNetworking = true` and `NSLocalNetworkUsageDescription`, and macOS Firewall allows **DevPulse**. |
| `DevPulse can't be opened` (macOS) | Run `xattr -cr "/Applications/DevPulse.app"` or Right-click → **Open**. |
| Duplicate API entries | Keep `emitNetworkFromWrapper: false` when `captureNetwork: true` (the defaults). |
| Port `9091` already in use | Close any existing DevPulse instance; the status pill shows the bind error directly. |

---

## Monorepo Layout

```text
devpulse/
├── packages/
│   ├── protocol/   # Shared event types, redaction, shape descriptor, cURL builder
│   ├── client/     # Generic React Native SDK (WS transport, ring buffer, interceptors)
│   └── adapter/    # Optional adapter (action traces, stores, networking, screens)
└── apps/
    └── desktop/    # Electron + React + Vite + TypeScript viewer + WS collector
```

## Development & Packaging

```bash
yarn install          # Install dependencies across all workspaces
yarn build:packages   # Build protocol, client, and adapter (ESM, .d.ts, CJS)
yarn dev              # Rebuild packages and launch Electron in hot-reload dev mode
yarn build            # Build packages + desktop app
yarn typecheck        # Strict tsc --noEmit across all workspaces
yarn dist:mac         # macOS .dmg + .zip (apps/desktop/release/)
yarn dist:win         # Windows NSIS .exe (build on Windows/CI)
yarn dist:linux       # Linux .AppImage (build on Linux/CI)
yarn clean            # Remove dist/ and out/ artifacts
```

### Local Code Graph (Graphify)

The local code graph lives in `graphify-out/` (see [interactive graph](./graphify-out/graph.html) and [architecture report](./graphify-out/GRAPH_REPORT.md)).

```bash
python3 -m venv .graphify-venv
.graphify-venv/bin/python -m pip install graphifyy==0.9.105

.graphify-venv/bin/graphify query "How does the client connect to the collector?"
.graphify-venv/bin/graphify update .
```

---

## Documentation

- **[SETUP.md](./SETUP.md)** — Team onboarding & step-by-step installation
- **[DOCS.md](./DOCS.md)** — Architecture, wire protocol, full SDK/adapter API reference, and security invariants
- **[ISSUES.md](./ISSUES.md)** — Bugs, root causes, and fixes log
- **[Issues](https://github.com/ddheer29/devpulse/issues)** — Report bugs or request features

---

## License

MIT © 2026 [Divyang Dheer](./LICENSE)
