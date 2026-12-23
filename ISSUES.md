# DevPulse — Issues & Fixes Log

A running log of bugs, integration issues, root causes, and fixes encountered while building and connecting **DevPulse** with React Native / `host app.mobile.react-native.v2`.

---

## Summary Index

| ID | Issue | Status | Area |
| --- | --- | --- | --- |
| [ISSUE-001](#issue-001) | Broken inline CJS build regex emitting `require('.cjs')` | Resolved | Build / Packages |
| [ISSUE-002](#issue-002) | macOS menu bar displays `"Electron"` instead of `"DevPulse"` in dev mode | Resolved (packaged build) | Desktop / macOS |
| [ISSUE-003](#issue-003) | Metro failed to resolve `@devpulse-tools/client` & `sourceExts` missing `cjs` | Resolved | Metro / RN Integration |
| [ISSUE-004](#issue-004) | Client silently skipped its own WebSocket connection (`ignoreUrl` self-match) | Resolved | Client SDK / Transport |
| [ISSUE-005](#issue-005) | Duplicate device entries created on every Metro reload | Resolved | Client SDK + Desktop |
| [ISSUE-006](#issue-006) | `TypeError: Object has been destroyed` when quitting with `Cmd + Q` | Resolved | Desktop (Main Process) |

---

## ISSUE-001

### Broken inline CJS build regex emitting `require('.cjs')`

- **Status:** Resolved
- **Date:** 2026-12-22
- **Area:** `@devpulse-tools/protocol`, `@devpulse-tools/client`, `@devpulse-tools/adapter`

**Symptom**
Requiring any compiled CommonJS package failed at runtime with:
```text
Error: Cannot find module '.cjs'
```

**Root Cause**
The inline `node -e` script inside `packages/*/package.json` had double-escaped quotes inside a double-quoted JSON/shell string, causing the shell to expand `$1` to an empty string during regex replacement.

**Fix**
- Created a shared cross-platform script [scripts/build-cjs.mjs](./scripts/build-cjs.mjs) that rewrites relative `require("./...")` calls to `require("./....cjs")` safely via a JS replacer function.
- Updated `build` scripts in `packages/protocol/package.json`, `packages/client/package.json`, and `packages/adapter/package.json` to call `node ../../scripts/build-cjs.mjs`.

**Verification**
- Rebuilt all three packages and verified CJS `require()` exports, header redaction, `describeShape()`, and no-op mode.

---

## ISSUE-002

### macOS menu bar displays `"Electron"` instead of `"DevPulse"` in dev mode

- **Status:** Resolved in packaged build (`yarn dist:mac` produces `DevPulse.app` with `CFBundleName = DevPulse`); dev mode still uses Electron's binary `Info.plist`.
- **Date:** 2026-12-22
- **Area:** `@devpulse-tools/desktop` (Electron main process)

**Symptom**
Window title and Dock icon showed **DevPulse**, while the bold top-left macOS application menu title still read `Electron`.

**Root Cause**
When launching via `electron-vite dev`, macOS reads the bold menu bar name from `node_modules/electron/dist/Electron.app/Contents/Info.plist` (`CFBundleName`).

**Fix**
- Added `"productName": "DevPulse"` to `apps/desktop/package.json`.
- Called `app.setName('DevPulse')`, set `app.setAboutPanelOptions(...)` with the DevPulse logo, and installed a custom macOS menu (`About DevPulse`, `Hide DevPulse`, `Quit DevPulse`) in `apps/desktop/src/main/index.ts`.

**Verification**
- Packaged via `electron-builder --mac` (`apps/desktop/electron-builder.yml`) producing `DevPulse-0.1.0-arm64.dmg` and `DevPulse-0.1.0-arm64-mac.zip`.
- Verified `DevPulse.app/Contents/Info.plist` sets `CFBundleName` and `CFBundleDisplayName` to `DevPulse`.

---

## ISSUE-003

### Metro failed to resolve `@devpulse-tools/client` & `sourceExts` missing `cjs`

- **Status:** Resolved
- **Date:** 2026-12-22
- **Area:** `host app.mobile.react-native.v2` Metro bundler + `@devpulse-tools/*` exports

**Symptom**
Reloading the iOS app threw:
```text
Error: Unable to resolve module @devpulse-tools/client from .../packages/mobile/DevPulseConfig.js
```

**Root Cause**
1. Metro was still running with the previous `metro.config.js` (reloading JS does not reload Metro's config), so `extraNodeModules` fell back to `node_modules/@devpulse-tools/client`.
2. While testing resolution with `metro-resolver`, `cfg.resolver.sourceExts` did not include `'cjs'`, causing default package resolution to pick `dist/index.cjs` instead of `dist/index.js`.

**Fix**
- Added `"react-native": "./dist/index.js"` (top-level and inside `exports["."]`) to:
  - `packages/protocol/package.json`
  - `packages/client/package.json`
  - `packages/adapter/package.json`
- Restarted Metro with `yarn start --reset-cache`.

**Verification**
- Verified via `metro-resolver` that `@devpulse-tools/client`, `@devpulse-tools/adapter`, and `@devpulse-tools/protocol` all resolve directly to `dist/index.js`.

---

## ISSUE-004

### Client silently skipped its own WebSocket connection (`ignoreUrl` self-match)

- **Status:** Resolved
- **Date:** 2026-12-22
- **Area:** `@devpulse-tools/client` (`WebSocketTransport`)

**Symptom**
App bundled cleanly and Electron was confirmed listening on `*:9091`, yet DevPulse remained stuck at `All devices (0)` with zero events.

**Root Cause**
- `shouldIgnoreUrl` in `packages/client/src/createClient.ts` correctly returns `true` for URLs containing `:<port>` (`:9091`) so the network interceptor won't capture DevTools' own traffic.
- However, `WebSocketTransport._connect()` in `packages/client/src/transport.ts` also called `if (this._opts.ignoreUrl(url)) return` on its own `ws://<host>:9091` URL, returning early before `new WebSocket(url)` was ever invoked.

**Fix**
- Removed the `if (this._opts.ignoreUrl(url)) return` guard from `WebSocketTransport._connect()` in `packages/client/src/transport.ts` (`ignoreUrl` applies only to HTTP interception, never to the transport socket itself).

**Verification**
- Confirmed `lsof -i :9091` showed Electron listening.
- Rebuilt `@devpulse-tools/client`, verified `ignoreUrl` no longer appears in `dist/transport.js`, and confirmed live connection on app reload.

---

## ISSUE-005

### Duplicate device entries created on every Metro reload

- **Status:** Resolved
- **Date:** 2026-12-22
- **Area:** `@devpulse-tools/client`, `@devpulse-tools/desktop`, `host app` dev config

**Symptom**
Reloading the iPhone app 3 times from Metro resulted in **4 entries** in the device dropdown (`All devices (4)`): 1 live (`●`) and 3 stale disconnected (`○`) entries with random IDs (`dev-mxyukpq5-eczwt5`, `dev-mxyuka74-2qny0n`, etc.).

**Root Cause**
1. In `packages/client/src/createClient.ts`, when `deviceName` was not supplied, `deviceId` fell back to `randomId('dev')`, generating a brand-new ID on every JS reload.
2. In `apps/desktop/src/main/collector.ts` and `apps/desktop/src/renderer/src/store/useDevToolsStore.ts`, sessions were keyed and filtered strictly by `sessionId` rather than deduplicating by `deviceId`, so every reload appended a new row and orphaned the previous disconnected session.
3. `packages/mobile/DevPulseConfig.js` did not pass a readable `deviceName`.

**Fix**
1. **Stable `deviceId` in client SDK** (`packages/client/src/createClient.ts`):
   - Falls back to `${appName}-${platform}-${osVersion}` (lowercased, hyphenated) instead of a random `dev-xxxxx` ID when `deviceName` isn't provided.
2. **Readable device model name in `host app`** (`host app.mobile.react-native.v2/packages/mobile/DevPulseConfig.js`):
   - Passes `deviceName` from `react-native-device-info` (`getModel()`), safely falling back to `'iOS Device'` / `'Android Device'` if unavailable.
3. **Deduplicate by `deviceId` on desktop** (`apps/desktop/src/main/collector.ts`, `apps/desktop/src/renderer/src/store/useDevToolsStore.ts`, `apps/desktop/src/renderer/src/components/TopBar.tsx`):
   - Reconnecting from the same `deviceId` replaces the stale session entry in place instead of creating a new row.
   - Late `close` events from a superseded session on the same device are ignored so the indicator stays `●` live.
   - Device filtering keys on `deviceId` so the user's selected device persists across Metro reloads.
   - Clicking **Clear** also prunes any disconnected (`○`) devices.

**Verification**
- Passed `@devpulse-tools/client` build, `@devpulse-tools/client` and `@devpulse-tools/desktop` typechecks, and `yarn build:desktop`.

**Follow-up Action**
- Restart DevPulse (`yarn dev`) to pick up the main-process `collector.ts` update, then reload the iPhone app — it will remain a single device entry (e.g. `host app · iPhone (ios)`) across reloads.

---

## ISSUE-006

### `TypeError: Object has been destroyed` when quitting with `Cmd + Q`

- **Status:** Resolved
- **Date:** 2026-12-22
- **Area:** `@devpulse-tools/desktop` (`apps/desktop/src/main/index.ts`, `collector.ts`)

**Symptom**
Closing the packaged macOS app with `Cmd + Q` while a device was connected threw an uncaught exception dialog:
```text
TypeError: Object has been destroyed
  at Object.onSessionUpdate (.../out/main/index.js)
  at WebSocket.emitClose (...)
```

**Root Cause**
On `before-quit`, `collector.stop()` closed active WebSockets after Electron had already destroyed `mainWindow`. Each socket's `close` listener invoked `onSessionUpdate` / `onStatusChange`, which called `mainWindow?.webContents.send(...)` on a destroyed (but non-null) `BrowserWindow`.

**Fix**
- Added a `sendToRenderer()` guard in `apps/desktop/src/main/index.ts` checking `isQuitting`, `mainWindow.isDestroyed()`, and `mainWindow.webContents.isDestroyed()` before calling `webContents.send`.
- Cleared `mainWindow = null` on the window `closed` event and set `isQuitting = true` in `before-quit`.
- Added `_isStopping` guard in `DevToolsCollector.stop()` (`apps/desktop/src/main/collector.ts`) so teardown socket closes do not emit `onSessionUpdate` or `onStatusChange`.

**Verification**
- Typechecked, rebuilt, and re-packaged `DevPulse-0.1.0-arm64.dmg`.

---

## Template for New Issues

```markdown
## ISSUE-XXX

### <Short descriptive title>

- **Status:** Open | Resolved | Known limitation
- **Date:** YYYY-MM-DD
- **Area:** <package / file>

**Symptom**
<What happened / error message>

**Root Cause**
<Why it happened>

**Fix**
<Exact changes and files updated>

**Verification**
<Commands/checks run and results>
```
