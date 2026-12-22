# DevPulse — Team Setup Guide

Follow this guide to install **DevPulse** on your machine and connect any React Native app (or `gstack` / Granite app) to monitor **API calls**, **logs/errors**, **JS performance**, and **Granite internals** (`Intent` traces, `ls`/`gs`/`ps` stores, `DynamicScreen`).

---

## 1. Install the Desktop App

### macOS (Apple Silicon — M1 / M2 / M3 / M4)

1. Download **`DevPulse-0.1.0-arm64.dmg`**.
2. Open the DMG and drag **DevPulse** into **Applications**.
3. First launch only (the internal team build is unsigned):
   - **Option A:** Right-click **DevPulse** in Applications → **Open** → confirm **Open**.
   - **Option B:** Run in Terminal:
     ```bash
     xattr -cr "/Applications/DevPulse.app"
     ```
4. Launch **DevPulse**. You should see a green pill in the top bar:
   ```text
   ws://<YOUR-LAN-IP>:9091
   ```

> **Using an Intel Mac, Windows, or Linux?**  
> Build from source in the `granite-devtools` repo:
> ```bash
> yarn install && yarn build:packages
> yarn workspace @devpulse/desktop electron-builder --mac --x64   # Intel Mac
> yarn dist:win                                                           # Windows (.exe)
> yarn dist:linux                                                         # Linux (.AppImage)
> ```

---

## 2. Connect Your React Native App

### Option A — Published package (recommended once published to npm / CodeArtifact)

```bash
yarn add -D @devpulse/client
# Optional, only if the app uses Granite / gstack:
yarn add -D @devpulse/granite
```

### Option B — Local sibling repo (no publishing required)

1. Clone `granite-devtools` next to your mobile repo:
   ```text
   Developer/
   ├── granite-devtools/
   └── your-rn-app/
   ```
2. Build the packages once:
   ```bash
   cd granite-devtools && yarn install && yarn build:packages
   ```
3. Map `@devpulse/{protocol,client,granite}` in your app's `metro.config.js` (inside `extraNodeModules` and `watchFolders`):
   ```js
   const fs = require('fs')
   const path = require('path')

   const devtoolsRoot = path.resolve(__dirname, '../granite-devtools/packages')
   const devtoolsModules = {}
   const devtoolsWatchFolders = []

   if (fs.existsSync(devtoolsRoot)) {
     for (const pkg of ['protocol', 'client', 'granite']) {
       const pkgPath = path.join(devtoolsRoot, pkg)
       if (fs.existsSync(pkgPath)) {
         devtoolsModules[`@devpulse/${pkg}`] = pkgPath
         devtoolsWatchFolders.push(pkgPath)
       }
     }
   }
   // Spread `...devtoolsModules` into `resolver.extraNodeModules`
   // Spread `...devtoolsWatchFolders` into `watchFolders`
   ```

---

## 3. Add the DevTools Bootstrap File

Create `DevPulseConfig.js` at your app root (next to `index.js`):

### Generic React Native app

```js
import {NativeModules, Platform} from 'react-native'
import {createDevToolsClient} from '@devpulse/client'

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
    return DeviceInfo.getModel?.() ?? DeviceInfo.default?.getModel?.()
  } catch {
    return Platform.OS === 'ios' ? 'iOS Device' : 'Android Device'
  }
}

const devtools = createDevToolsClient({
  appName: 'MyApp',
  deviceName: resolveDeviceName(),
  platform: Platform.OS,
  osVersion: String(Platform.Version ?? ''),
  host: resolvePackagerHost(),
  port: 9091,
  // Disabled outside __DEV__ by default. Set `isEnabled: true` only for opt-in QA builds.
  ignoreUrls: [/:8081\/(symbolicate|logs|status|message|hot)/i],
})

devtools.start()
```

### Granite / `gstack` app (adds Intent Engine, `ls`/`gs`/`ps` stores & screens)

```js
import {createGraniteAdapter} from '@devpulse/granite'

// ...after creating `devtools` above:
const devPulse = createGraniteAdapter(devtools, {
  sensitiveStorePaths: [/cardData/i, /wrappedKey/i, /keyRef/i, /decrypted/i],
})

globalThis.__DEVPULSE_GRANITE_ADAPTER__ = devPulse
devtools.start()
```

Then require it in `index.js` **strictly inside `__DEV__`**:

```js
if (__DEV__) {
  require('./DevPulseConfig')
}
```

*(Production/release mobile builds do not include or activate the client.)*

---

## 4. Device Connection Cheat Sheet

| Device | Host used | Extra step |
| --- | --- | --- |
| **iOS Simulator** | `localhost` (auto) | None |
| **Physical iPhone** | Computer's LAN IP (auto from Metro) | Same Wi-Fi; allow port `9091` if macOS Firewall prompts |
| **Android Emulator** | `localhost` (auto) | Click **`adb reverse`** in the DevPulse top bar (or run `adb reverse tcp:9091 tcp:9091`) |
| **Physical Android (USB)** | `localhost` (auto) | Click **`adb reverse`** in the top bar |
| **Physical Android (Wi-Fi)** | Computer's LAN IP (auto from Metro) | Same Wi-Fi; allow port `9091` in firewall |

---

## 5. Run & Verify

1. Open **DevPulse** (confirm green `ws://<IP>:9091` pill).
2. Start Metro with a clean cache **once** after editing `metro.config.js`:
   ```bash
   yarn start --reset-cache
   ```
3. Launch or reload your app (`R` in Metro).
4. Verify your device appears in the top bar selector (`● MyApp · iPhone (ios)`) and check the tabs:
   - **Network** — API calls, headers, bodies, timing bar, **Copy as cURL**
   - **Logs** — `console.*` (all args preserved), warnings, crashes & stack traces
   - **Performance** — live JS FPS chart, dropped frames, API P95 & waterfall
   - **Granite** — Intent Engine traces, `ls`/`gs`/`ps` live store trees + diffs, `DynamicScreen` configs

---

## 6. Useful Controls & Shortcuts

- `Cmd/Ctrl + K` — focus search in the current tab
- `Cmd/Ctrl + L` — clear events (and prune disconnected devices)
- `1` / `2` / `3` / `4` — switch tabs (Network / Logs / Performance / Granite)
- **Pause / Resume** — freeze the stream while inspecting a specific request
- **Export / Import** — save and share a captured `.json` session with teammates

---

## 7. Quick Troubleshooting

| Problem | Fix |
| --- | --- |
| `Unable to resolve module @devpulse/client` | Restart Metro with `yarn start --reset-cache` (Metro only reads `metro.config.js` at startup). Confirm `granite-devtools/packages/*/dist` exists (`yarn build:packages`). |
| Device stays at `All devices (0)` | Ensure **DevPulse** is open and showing green `ws://...:9091`. On Android, click **`adb reverse`**. On physical devices, verify same Wi-Fi and firewall allows port `9091`. |
| Physical iPhone can't connect | Check `Info.plist` has `NSAllowsLocalNetworking = true` and `NSLocalNetworkUsageDescription` set, and confirm macOS Firewall allows **DevPulse**. |
| `DevPulse can't be opened` (macOS) | Run `xattr -cr "/Applications/DevPulse.app"` or Right-click → Open. |
| Duplicate entries after reload | Update to `0.1.0+` where sessions are deduplicated by `deviceId` (see `ISSUES.md` → `ISSUE-005`). |
