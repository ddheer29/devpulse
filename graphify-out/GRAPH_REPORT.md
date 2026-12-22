# Graph Report - granite-devtools  (2026-12-22)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 378 nodes · 709 edges · 19 communities (18 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 6 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17

## God Nodes (most connected - your core abstractions)
1. `createDevToolsClient()` - 18 edges
2. `WebSocketTransport` - 13 edges
3. `compilerOptions` - 13 edges
4. `DevToolsEnvelope` - 12 edges
5. `NetworkTab()` - 12 edges
6. `RedactionOptions` - 11 edges
7. `safeSerialize()` - 11 edges
8. `react` - 11 edges
9. `RingBuffer` - 10 edges
10. `SessionInfo` - 9 edges

## Surprising Connections (you probably didn't know these)
- `GraniteTabProps` --references--> `StorePrefix`  [EXTRACTED]
  apps/desktop/src/renderer/src/components/GraniteTab.tsx → packages/protocol/src/types.ts
- `NetworkTabProps` --references--> `NetworkEntry`  [EXTRACTED]
  apps/desktop/src/renderer/src/components/NetworkTab.tsx → packages/protocol/src/types.ts
- `FpsRecord` --inherits--> `FpsSamplePayload`  [EXTRACTED]
  apps/desktop/src/renderer/src/store/useDevToolsStore.ts → packages/protocol/src/types.ts
- `IntentTraceRecord` --inherits--> `IntentTracePayload`  [EXTRACTED]
  apps/desktop/src/renderer/src/store/useDevToolsStore.ts → packages/protocol/src/types.ts
- `LogRecord` --inherits--> `LogEntryPayload`  [EXTRACTED]
  apps/desktop/src/renderer/src/store/useDevToolsStore.ts → packages/protocol/src/types.ts

## Import Cycles
- None detected.

## Communities (19 total, 1 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.08
Nodes (47): App(), GraniteSubTab, GraniteTab(), GraniteTabProps, JsonNode(), JsonViewer(), JsonViewerProps, renderPrimitive() (+39 more)

### Community 1 - "Community 1"
Cohesion: 0.08
Nodes (38): ConsoleInterceptorOptions, extractStack(), formatArgSummary(), installConsoleInterceptor(), LEVELS, createDevToolsClient(), createNoopClient(), defaultIsEnabled() (+30 more)

### Community 2 - "Community 2"
Cohesion: 0.07
Nodes (33): dependencies, ws@^8.18.1, devDependencies, electron@^35.0.0, electron-vite@^3.1.0, react@^19.0.0, react-dom@^19.0.0, @types/node@^22.13.0 (+25 more)

### Community 3 - "Community 3"
Cohesion: 0.10
Nodes (32): DEFAULT_IGNORED_PATTERNS, installNetworkInterceptor(), NetworkInterceptorOptions, nextRequestId(), parseResponseHeaders(), serializeBody(), TrackedXhrMeta, createGraniteAdapter() (+24 more)

### Community 4 - "Community 4"
Cohesion: 0.06
Nodes (32): @granite-devtools/protocol@0.1.0, @granite-devtools/protocol, dependencies, @granite-devtools/protocol@0.1.0, exports, main, module, name (+24 more)

### Community 5 - "Community 5"
Cohesion: 0.13
Nodes (18): AdbReverseResult, runAdbReverse(), CollectorCallbacks, ConnectedSession, DevToolsCollector, getLanIps(), ServerStatus, createWindow() (+10 more)

### Community 6 - "Community 6"
Cohesion: 0.12
Nodes (16): description, devDependencies, typescript@^5.8.3, name, private, scripts, build, build:desktop (+8 more)

### Community 7 - "Community 7"
Cohesion: 0.14
Nodes (13): compilerOptions, declaration, declarationMap, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, module, moduleResolution (+5 more)

### Community 8 - "Community 8"
Cohesion: 0.15
Nodes (12): exports, main, module, name, private, react-native, scripts, build (+4 more)

### Community 9 - "Community 9"
Cohesion: 0.17
Nodes (11): compilerOptions, jsx, lib, module, moduleResolution, noEmit, paths, target (+3 more)

### Community 10 - "Community 10"
Cohesion: 0.18
Nodes (10): compilerOptions, declaration, declarationMap, module, moduleResolution, outDir, rootDir, sourceMap (+2 more)

### Community 11 - "Community 11"
Cohesion: 0.18
Nodes (10): compilerOptions, declaration, declarationMap, module, moduleResolution, outDir, rootDir, sourceMap (+2 more)

### Community 12 - "Community 12"
Cohesion: 0.25
Nodes (8): compilerOptions, declaration, declarationMap, module, moduleResolution, outDir, rootDir, sourceMap

### Community 13 - "Community 13"
Cohesion: 0.29
Nodes (5): extends, include, extends, include, ../../tsconfig.base.json

### Community 14 - "Community 14"
Cohesion: 0.33
Nodes (6): compilerOptions, module, moduleResolution, noEmit, target, types

### Community 15 - "Community 15"
Cohesion: 0.33
Nodes (5): compilerOptions, outDir, rootDir, extends, include

### Community 16 - "Community 16"
Cohesion: 0.33
Nodes (5): compilerOptions, outDir, rootDir, extends, include

### Community 17 - "Community 17"
Cohesion: 0.33
Nodes (5): compilerOptions, outDir, rootDir, extends, include

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Community 0` to `Community 2`, `Community 5`?**
  _High betweenness centrality (0.117) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `createDevToolsClient()` (e.g. with `.enqueue()` and `.isConnected()`) actually correct?**
  _`createDevToolsClient()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.08357685563997662 - nodes in this community are weakly interconnected._
- **Why does `@granite-devtools/protocol` connect `Community 4` to `Community 2`?**
  _High betweenness centrality (0.108) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.07597895967270601 - nodes in this community are weakly interconnected._
- **Why does `electron` connect `Community 2` to `Community 5`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.06827880512091039 - nodes in this community are weakly interconnected._