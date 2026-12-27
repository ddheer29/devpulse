<div align="center">

<img src="./apps/desktop/src/renderer/src/assets/devpulse-icon.svg" alt="DevPulse" width="96" height="96" />

# DevPulse

**A desktop app for inspecting your React Native apps.**

Monitor **API calls**, **logs & errors**, **live JS performance**, **state changes**, and **action traces** in real time — from iOS Simulator, Android Emulator, and physical devices.

[![@devpulse-tools/client](https://img.shields.io/npm/v/@devpulse-tools/client.svg?style=flat-square&label=client)](https://www.npmjs.com/package/@devpulse-tools/client)
[![@devpulse-tools/adapter](https://img.shields.io/npm/v/@devpulse-tools/adapter.svg?style=flat-square&label=adapter)](https://www.npmjs.com/package/@devpulse-tools/adapter)
[![GitHub Release](https://img.shields.io/github/v/release/ddheer29/devpulse?style=flat-square&label=download)](https://github.com/ddheer29/devpulse/releases/latest)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg?style=flat-square)](./LICENSE)

[Features](#what-you-can-do-with-devpulse) • [Download](#download) • [Setup](#setup-with-your-react-native-project) • [Usage](#usage) • [Options](#options-reference) • [Troubleshooting](#troubleshooting)

</div>

---

## What You Can Do With DevPulse

<p align="center">
  <img src="./assets/network-response.jpg" alt="DevPulse Network Inspector — Response JSON and cURL export" width="48%" />
  <img src="./assets/performance.jpg" alt="DevPulse Performance Monitor — Live JS FPS chart" width="48%" />
</p>

<p align="center">
  <img src="./assets/network-request.jpg" alt="DevPulse Network Inspector — Request payload" width="48%" />
  <img src="./assets/logs.jpg" alt="DevPulse Logs and Error Console" width="48%" />
</p>

DevPulse runs as a standalone desktop app on macOS, Windows, and Linux and connects to your React Native app over a local WebSocket (`ws://localhost:9091`).

- **Inspect API & Network Calls** — Automatically captures `fetch`, `axios`, and `XMLHttpRequest` requests once (no duplicate entries) with method/status/search filters, TTFB & download timing breakdown, headers, request/response JSON bodies, and **one-click cURL export**.
- **View Logs & Global Errors** — Captures `console.debug`, `log`, `info`, `warn`, `error`, unhandled JS errors, and unhandled promise rejections while preserving **all arguments** and full stack traces.
- **Monitor JS Performance** — Live JS-thread FPS & dropped-frame chart, API P95 latency, custom marks/measures, screen mount timings, and React `<Profiler>` render timings.
- **Inspect State & Action Flows *(optional)*** — Add `@devpulse-tools/adapter` to trace action flows, view live `ls` / `gs` / `ps` store trees and before/after diffs, and inspect dynamic screen configs.
- **Automatic Security Redaction** — Redacts sensitive headers (`Authorization`, `Cookie`, `x-api-key`, tokens) and sensitive keys (`password`, `token`, `secret`, `cvv`, `cardNumber`, etc.) automatically.
- **Zero Production Footprint** — Disabled by default outside `__DEV__` (returns a no-op stub with no sockets or patched globals).
- **Share Debugging Sessions** — Export and import captured `.json` sessions to share with your team.

---

## Download

Click your platform below for a direct download (**v0.1.3**), or browse all versions on **[GitHub Releases](https://github.com/ddheer29/devpulse/releases/latest)**:

| Platform | Download |
| --- | --- |
| **macOS** (Apple Silicon — M1/M2/M3/M4) | [DevPulse-0.1.3-arm64.dmg](https://github.com/ddheer29/devpulse/releases/latest/download/DevPulse-0.1.3-arm64.dmg) · [`.zip`](https://github.com/ddheer29/devpulse/releases/latest/download/DevPulse-0.1.3-arm64-mac.zip) |
| **macOS** (Intel) | [DevPulse-0.1.3-x64.dmg](https://github.com/ddheer29/devpulse/releases/latest/download/DevPulse-0.1.3-x64.dmg) · [`.zip`](https://github.com/ddheer29/devpulse/releases/latest/download/DevPulse-0.1.3-mac.zip) |
| **Windows** (x64) | [DevPulse-Setup-0.1.3-x64.exe](https://github.com/ddheer29/devpulse/releases/latest/download/DevPulse-Setup-0.1.3-x64.exe) |
| **Linux** (x86_64) | [DevPulse-0.1.3-x86_64.AppImage](https://github.com/ddheer29/devpulse/releases/latest/download/DevPulse-0.1.3-x86_64.AppImage) |

### macOS First Launch (Unsigned Build)

If macOS shows *"DevPulse can't be opened"*:
- **Right-click** **DevPulse** in Applications → **Open** → confirm **Open**, **or**
- Run in Terminal:
  ```bash
  xattr -cr "/Applications/DevPulse.app"
  ```

When DevPulse opens, you should see a green pill in the top bar:

```text
ws://<YOUR-LAN-IP>:9091
```

---

## Setup With Your React Native Project

No native Pod or Gradle changes are needed.

### 1. Install the Client SDK

```bash
# Yarn
yarn add -D @devpulse-tools/client

# npm
npm install --save-dev @devpulse-tools/client
```

*(Optional)* If you also want action flow traces, live store diffs, or dynamic screen inspection:

```bash
yarn add -D @devpulse-tools/adapter
```

### 2. Create `DevPulseConfig.js`

Add a `DevPulseConfig.js` file next to `index.js` at the root of your React Native project:

```javascript
import {NativeModules, Platform} from 'react-native'
import {createDevToolsClient} from '@devpulse-tools/client'

// Simulator uses `localhost`; physical devices auto-use your machine's LAN IP from Metro.
const resolvePackagerHost = () => {
  const scriptURL = NativeModules.SourceCode?.scriptURL
  if (typeof scriptURL === 'string') {
    const match = scriptURL.match(/^https?:\/\/([^:/?#]+)/i)
    if (match && match[1]) return match[1]
  }
  return 'localhost'
}

// Optional: uses `react-native-device-info` if already installed in your project.
const resolveDeviceName = () => {
  try {
    const DeviceInfo = require('react-native-device-info')
    const model = DeviceInfo.getModel?.() ?? DeviceInfo.default?.getModel?.()
    if (model) return model
  } catch {
    // Fallback when react-native-device-info is not installed.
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
  ignoreUrls: [/:8081\/(symbolicate|logs|status|message|hot)/i],
})

devtools.start()
```

### 3. Import It in `index.js` (Dev Only)

Require `DevPulseConfig.js` strictly inside `if (__DEV__)` **before** registering your app component:

```javascript
import {AppRegistry} from 'react-native'
import App from './App'
import {name as appName} from './app.json'

if (__DEV__) {
  require('./DevPulseConfig')
}

AppRegistry.registerComponent(appName, () => App)
```

> Keeping it inside `if (__DEV__)` ensures DevPulse never runs in production builds.

### 4. Connect Your Device

1. Open the **DevPulse** desktop app.
2. Check the table below for your device:

| Device | Extra step |
| --- | --- |
| **iOS Simulator** | None — connects automatically via `localhost`. |
| **Physical iPhone** | Same Wi-Fi as your Mac. Allow port `9091` if Firewall prompts. |
| **Android Emulator** | Click **`adb reverse`** in DevPulse's top bar (or run `adb reverse tcp:9091 tcp:9091`). |
| **Physical Android (USB)** | Click **`adb reverse`** in DevPulse's top bar. |
| **Physical Android (Wi-Fi)** | Same Wi-Fi as your computer. Allow port `9091` in your firewall. |

3. Start Metro (`yarn start --reset-cache`) and run your app (`yarn ios` or `yarn android`).
4. Your app will appear in DevPulse's top bar device selector.

---

## Usage

Once connected, **API calls**, **`console.*` logs**, **unhandled errors**, and **JS FPS** are captured automatically.

### Custom Logs

```typescript
import {devtools} from './DevPulseConfig'

devtools.log('info', 'Auth', 'User signed in', {userId: 42})
```

### Performance Marks & Measures

```typescript
import {devtools} from './DevPulseConfig'

// Named mark
devtools.mark('checkout:start')
await submitOrder()
devtools.measure('checkout:total', 'checkout:start', 'custom', {items: 3})

// Or timestamp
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

### Optional: State, Action Traces & Screen Configs (`@devpulse-tools/adapter`)

```javascript
import {createDevToolsClient} from '@devpulse-tools/client'
import {createAppAdapter} from '@devpulse-tools/adapter'

export const devtools = createDevToolsClient({
  appName: 'MyApp',
  isEnabled: __DEV__,
  host: resolvePackagerHost(),
  port: 9091,
})

export const devPulse = createAppAdapter(devtools, {
  sensitiveStorePaths: [/cardData/i, /wrappedKey/i, /keyRef/i, /decrypted/i],
})

globalThis.__DEVPULSE_ADAPTER__ = devPulse
devtools.start()
```

Keep adapter calls optional-chained so production code stays a safe no-op:

```typescript
const adapter = (globalThis as any).__DEVPULSE_ADAPTER__

// Time API calls without duplicating XHR network entries
const trackedMakeApiCall = adapter
  ? adapter.wrapMakeApiCall(Networking.makeApiCall)
  : Networking.makeApiCall

// Action / Intent traces
adapter?.recordIntentTrace?.({
  traceId: `intent-${Date.now().toString(36)}`,
  phase: 'action.end',
  outcome: 'ok',
  message: 'Action finished',
})

// Store changes (sensitive paths send shape only, never raw values)
adapter?.recordStoreChange?.({
  store: 'ls',
  operation: 'write',
  path: 'ls.user.name',
  version: 1,
  isSuccess: true,
  previousValue: 'Guest',
  nextValue: 'Alex',
})

// Dynamic screen config & mount timing
adapter?.recordScreenConfig?.({
  route: 'HomeScreen',
  title: 'Home',
  mountDurationMs: 42,
})
```

---

## Options Reference

### `createDevToolsClient(options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `appName` | `string` | *(required)* | Name shown in the device selector. |
| `appVersion` | `string` | `undefined` | Optional app version label. |
| `platform` | `'ios' \| 'android' \| 'web' \| 'unknown'` | auto-detected | Platform badge in DevPulse. |
| `osVersion` | `string` | `undefined` | Device OS version string. |
| `deviceName` | `string` | auto-generated | Human-readable device label. |
| `isEmulator` | `boolean` | `undefined` | Marks simulator/emulator sessions. |
| `isEnabled` | `boolean` | `__DEV__` | When `false`, returns a zero-overhead no-op stub. |
| `host` | `string` | `'localhost'` | DevPulse desktop host (`localhost` or LAN IP). |
| `port` | `number` | `9091` | DevPulse WebSocket port. |
| `captureNetwork` | `boolean` | `true` | Automatically capture `fetch` / `axios` / XHR calls. |
| `captureConsole` | `boolean` | `true` | Capture `console.debug/log/info/warn/error`. |
| `captureErrors` | `boolean` | `true` | Capture unhandled JS errors & promise rejections. |
| `captureFps` | `boolean` | `true` | Sample JS-thread FPS and dropped frames. |
| `fpsSampleIntervalMs` | `number` | `1000` | FPS reporting window in milliseconds. |
| `maxBufferSize` | `number` | `600` | Queued event cap while disconnected. |
| `flushIntervalMs` | `number` | `150` | Batch flush interval in milliseconds. |
| `maxBodySize` | `number` | `65536` | Max request/response body size before truncation. |
| `ignoreUrls` | `Array<string \| RegExp>` | `[]` | Extra URL patterns to ignore. |
| `redaction` | `RedactionOptions` | `{isEnabled: true}` | Header & sensitive-key redaction rules. |

### `createAppAdapter(client, options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `sensitiveStorePaths` | `RegExp[]` | `[]` | Store paths reported by **shape only** (never raw values). |
| `includeScreenConfig` | `boolean` | `true` | Include serialized screen config JSON alongside counts. |
| `emitNetworkFromWrapper` | `boolean` | `false` | Keeps `wrapMakeApiCall` perf-only to avoid duplicate network entries. |

---

## Keyboard Shortcuts

- **`Cmd/Ctrl + K`** — Focus search in the current tab
- **`Cmd/Ctrl + L`** — Clear current events
- **`1`–`4`** — Switch tabs (`Network`, `Logs`, `Performance`, `Inspector`)

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `Unable to resolve module @devpulse-tools/client` | Run `yarn add -D @devpulse-tools/client` and restart Metro with `yarn start --reset-cache`. |
| Device stays at `All devices (0)` | Make sure DevPulse is open and shows green `ws://...:9091`. On Android, click **`adb reverse`**. On physical devices, confirm same Wi-Fi and port `9091` is allowed. |
| Physical iPhone can't connect | Ensure `Info.plist` allows local networking (`NSAllowsLocalNetworking = true` and `NSLocalNetworkUsageDescription`) and macOS Firewall allows **DevPulse**. |
| `DevPulse can't be opened` (macOS) | Run `xattr -cr "/Applications/DevPulse.app"` or Right-click → **Open**. |
| Duplicate API entries | Keep `emitNetworkFromWrapper: false` when `captureNetwork: true`. |
| Port `9091` already in use | Close any other running DevPulse window. |

---

## More Docs & Links

- **[Full Technical Reference](./DOCS.md)** — Architecture, wire protocol, and redaction details
- **[Issues & Bug Reports](https://github.com/ddheer29/devpulse/issues)**

---

## License

Licensed under the [Apache License, Version 2.0](./LICENSE) © 2026 Divyang Dheer.
