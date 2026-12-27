# `@devpulse-tools/protocol`

Shared TypeScript types, WebSocket wire protocol, redaction helpers, safe serialization utilities, and cURL builder for **[DevPulse](https://github.com/ddheer29/devpulse)** — a desktop monitoring tool for React Native apps.

> Most React Native users should install [`@devpulse-tools/client`](https://www.npmjs.com/package/@devpulse-tools/client) instead (it includes this package automatically).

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

```bash
# Yarn
yarn add -D @devpulse-tools/protocol

# npm
npm install --save-dev @devpulse-tools/protocol
```

---

## What's Included

| Utility / Export | Purpose |
| --- | --- |
| `PROTOCOL_VERSION`, `DEFAULT_PORT` (`9091`), `REDACTED_VALUE` | Shared collector & SDK constants. |
| `WireMessage`, `DevToolsEnvelope`, `EventChannel` | Typed WebSocket protocol messages between RN client and DevPulse desktop. |
| `redactHeaders`, `redactObject`, `isSensitiveKey` | Automatic redaction for auth headers, tokens, passwords, and sensitive store paths. |
| `safeSerialize`, `describeShape`, `describeError`, `estimateByteSize`, `tryParseJson` | Bounded, circular-safe serialization and shape-only descriptions. |
| `buildCurlCommand` | Generates shell-escaped `curl` commands from captured network requests. |

---

## Related Packages & Links

- **[Desktop App Downloads (macOS, Windows, Linux)](https://github.com/ddheer29/devpulse/releases/latest)**
- **[`@devpulse-tools/client`](https://www.npmjs.com/package/@devpulse-tools/client)** — React Native client SDK
- **[`@devpulse-tools/adapter`](https://www.npmjs.com/package/@devpulse-tools/adapter)** — Optional adapter for action traces, store diffs & screens
- **[GitHub Repository & Full Setup Guide](https://github.com/ddheer29/devpulse#readme)**

---

## License

Licensed under the [Apache License, Version 2.0](https://github.com/ddheer29/devpulse/blob/main/LICENSE) © 2026 Divyang Dheer.
