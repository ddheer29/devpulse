# `@devpulse-tools/client`

Lightweight React Native client SDK for **[DevPulse](https://github.com/ddheer29/devpulse)** — inspect API calls, logs & errors, and live JS performance from iOS Simulator, Android Emulator, and physical devices.

- Zero native Pod or Gradle changes required
- Disabled by default outside `__DEV__` (zero production overhead)
- Automatic sensitive header & key redaction

---

## Screenshots

<p align="center">
  <img src="https://raw.githubusercontent.com/ddheer29/devpulse/main/assets/network-response.jpg" alt="DevPulse Network Inspector" width="48%" />
  <img src="https://raw.githubusercontent.com/ddheer29/devpulse/main/assets/performance.jpg" alt="DevPulse Performance Monitor" width="48%" />
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/ddheer29/devpulse/main/assets/network-request.jpg" alt="DevPulse Request Body and cURL" width="48%" />
  <img src="https://raw.githubusercontent.com/ddheer29/devpulse/main/assets/logs.jpg" alt="DevPulse Logs Console" width="48%" />
</p>

---

## 1. Download the Desktop App

Download the latest **DevPulse** desktop app for macOS, Windows, or Linux from **[GitHub Releases](https://github.com/ddheer29/devpulse/releases/latest)**.

---

## 2. Install

```bash
# Yarn
yarn add -D @devpulse-tools/client

# npm
npm install --save-dev @devpulse-tools/client
```

---

## 3. Quick Start

Create `DevPulseConfig.js` next to `index.js`:

```javascript
import {NativeModules, Platform} from 'react-native'
import {createDevToolsClient} from '@devpulse-tools/client'

const resolvePackagerHost = () => {
  const scriptURL = NativeModules.SourceCode?.scriptURL
  if (typeof scriptURL === 'string') {
    const match = scriptURL.match(/^https?:\/\/([^:/?#]+)/i)
    if (match && match[1]) return match[1]
  }
  return 'localhost'
}

export const devtools = createDevToolsClient({
  appName: 'MyApp',
  platform: Platform.OS,
  osVersion: String(Platform.Version ?? ''),
  host: resolvePackagerHost(),
  port: 9091,
  ignoreUrls: [/:8081\/(symbolicate|logs|status|message|hot)/i],
})

devtools.start()
```

Import it inside `if (__DEV__)` in `index.js` **before** `AppRegistry.registerComponent`:

```javascript
if (__DEV__) {
  require('./DevPulseConfig')
}
```

On Android Emulator or USB device, click **`adb reverse`** in DevPulse's top bar (or run `adb reverse tcp:9091 tcp:9091`).

---

## What Gets Captured Automatically

- **Network:** `fetch`, `axios`, and `XMLHttpRequest` (headers, bodies, TTFB/download timings, **Copy as cURL**).
- **Logs & Errors:** `console.debug/log/info/warn/error` (preserving **all arguments**), unhandled JS errors, and promise rejections.
- **Performance:** live JS-thread FPS and dropped frames, plus manual `devtools.mark()`, `devtools.measure()`, and `devtools.recordRender()`.

---

## Related Packages & Links

- **[Full Setup Guide & API Reference](https://github.com/ddheer29/devpulse#readme)**
- **[`@devpulse-tools/adapter`](https://www.npmjs.com/package/@devpulse-tools/adapter)** — Optional adapter for action traces, store diffs & dynamic screens
- **[`@devpulse-tools/protocol`](https://www.npmjs.com/package/@devpulse-tools/protocol)** — Shared wire protocol & redaction utilities
- **[Issues & Feedback](https://github.com/ddheer29/devpulse/issues)**

---

## License

Licensed under the [Apache License, Version 2.0](https://github.com/ddheer29/devpulse/blob/main/LICENSE) © 2026 Divyang Dheer.
