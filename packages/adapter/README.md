# `@devpulse-tools/adapter`

Optional adapter for **[DevPulse](https://github.com/ddheer29/devpulse)** to trace action flows, inspect live `ls` / `gs` / `ps` store trees & diffs, track dynamic screen configs, and time API calls.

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

## Installation

Install alongside [`@devpulse-tools/client`](https://www.npmjs.com/package/@devpulse-tools/client):

```bash
# Yarn
yarn add -D @devpulse-tools/client @devpulse-tools/adapter

# npm
npm install --save-dev @devpulse-tools/client @devpulse-tools/adapter
```

---

## Quick Usage

```javascript
import {createDevToolsClient} from '@devpulse-tools/client'
import {createAppAdapter} from '@devpulse-tools/adapter'

export const devtools = createDevToolsClient({
  appName: 'MyApp',
  isEnabled: __DEV__,
  port: 9091,
})

export const devPulse = createAppAdapter(devtools, {
  sensitiveStorePaths: [/cardData/i, /wrappedKey/i, /keyRef/i, /decrypted/i],
})

globalThis.__DEVPULSE_ADAPTER__ = devPulse
devtools.start()
```

### Methods

| Method | Purpose |
| --- | --- |
| `recordIntentTrace(payload)` | Emits an action / Intent trace (and an `intent` perf measure when `durationMs` is set). |
| `recordIntentActionResult(params)` | Logs shape-only results (`describeShape`) and safe error summaries (`describeError`). |
| `recordStoreChange(input)` | Reports store `write` / `merge` / `snapshot` mutations (sensitive paths send shape only). |
| `recordStoreSnapshot(store, rootValue, screenRoute?)` | Sends a full snapshot for `'ls'`, `'gs'`, or `'ps'`. |
| `recordScreenConfig(input)` | Reports screen config metadata and mount duration. |
| `wrapMakeApiCall(fn)` | Times API helper calls without duplicating XHR network entries. |

---

## Related Packages & Links

- **[Desktop App Downloads (macOS, Windows, Linux)](https://github.com/ddheer29/devpulse/releases/latest)**
- **[Full Setup Guide & API Reference](https://github.com/ddheer29/devpulse#readme)**
- **[`@devpulse-tools/client`](https://www.npmjs.com/package/@devpulse-tools/client)** — React Native client SDK
- **[`@devpulse-tools/protocol`](https://www.npmjs.com/package/@devpulse-tools/protocol)** — Shared wire protocol & redaction utilities

---

## License

Licensed under the [Apache License, Version 2.0](https://github.com/ddheer29/devpulse/blob/main/LICENSE) © 2026 Divyang Dheer.
