# @udaychauhan/react-native-stockfish — Complete Documentation

> **Version**: 0.3.3 · **Stockfish Engine**: 17 · **Architecture**: React Native TurboModule (New Architecture)
> **Platforms**: Android & iOS · **License**: MIT

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Installation](#installation)
4. [API Reference](#api-reference)
5. [UCI Protocol Primer](#uci-protocol-primer)
6. [Usage Guide](#usage-guide)
   - [Basic Setup](#basic-setup)
   - [Initializing the Engine](#initializing-the-engine)
   - [Analyzing a Position](#analyzing-a-position)
   - [Playing Against the Engine](#playing-against-the-engine)
   - [Stopping & Cleanup](#stopping--cleanup)
7. [Full Working Example](#full-working-example)
8. [Platform Internals](#platform-internals)
   - [How It Works (High-Level)](#how-it-works-high-level)
   - [Android](#android)
   - [iOS](#ios)
   - [C++ Bridge Layer](#c-bridge-layer)
   - [Stream Redirection (FakeStream)](#stream-redirection-fakestream)
9. [NNUE Neural Network Files](#nnue-neural-network-files)
10. [Upgrading Stockfish Sources](#upgrading-stockfish-sources)
11. [Troubleshooting](#troubleshooting)
12. [Development Workflow](#development-workflow)

---

## Overview

`@udaychauhan/react-native-stockfish` is a React Native library that embeds the **Stockfish 17** chess engine directly into your mobile application. It exposes a simple React hook — `useStockfish` — that lets you:

- **Start and stop** the Stockfish engine
- **Send UCI commands** to the engine (positions, analysis, move searches, etc.)
- **Receive engine output** via event callbacks (best moves, evaluations, info lines)

The engine runs as native C++ code on the device, compiled from the official Stockfish sources with NNUE neural network evaluation. Communication between JavaScript and the engine happens through a TurboModule bridge with custom stream redirection.

---

## Architecture

```mermaid
graph TB
    subgraph "JavaScript Layer"
        A["useStockfish Hook<br/>(src/index.tsx)"]
        B["NativeReactNativeStockfish<br/>(TurboModule Spec)"]
        C[NativeEventEmitter]
    end

    subgraph "Native Bridge"
        D["Android: ReactNativeStockfishModule.kt<br/>iOS: ReactNativeStockfish.mm"]
        E["JNI Adapter (Android)<br/>cpp-adapter.cpp"]
    end

    subgraph "C++ Core"
        F["react-native-stockfish.cpp<br/>(Bridge Functions)"]
        G["FakeStream<br/>(stdin/stdout/stderr redirection)"]
        H["Stockfish 17 Engine<br/>(stockfish_core)"]
        I["NNUE Files<br/>(nn-*.nnue)"]
    end

    A -->|"stockfishLoop()<br/>sendCommand()<br/>stopStockfish()"| B
    B -->|TurboModule| D
    C -->|"stockfish-output<br/>stockfish-error"| A
    D -->|Events| C
    D --> E
    E --> F
    F -->|"fakein <<"|G
    G -->|"fakeout >>"|F
    G <-->|"redirect<br/>cin/cout/cerr"| H
    H --> I
```

### Data Flow

1. **JS → Engine**: `sendCommandToStockfish("uci")` → TurboModule → Native Module → JNI/ObjC → `stockfish_stdin_write()` → `fakein` stream → Stockfish reads it as stdin
2. **Engine → JS**: Stockfish writes to `cout` (redirected to `fakeout`) → Native polling loop reads via `stockfish_stdout_read()` → NativeEventEmitter emits `"stockfish-output"` → `onOutput` callback fires in JS

---

## Installation

```bash
# Using npm
npm install @udaychauhan/react-native-stockfish

# Using yarn
yarn add @udaychauhan/react-native-stockfish
```

### iOS Additional Step

```bash
cd ios && pod install
```

> [!IMPORTANT]
> The first build will download the NNUE neural network files (~78 MB total) from `tests.stockfishchess.org`. Ensure you have internet access during the initial build. On Android, these are fetched by CMake; on iOS, by a CocoaPods script phase.

### Requirements

| Requirement | Minimum |
|---|---|
| React Native | 0.71+ (TurboModule / New Architecture support) |
| iOS | `min_ios_version_supported` (set by React Native) |
| Android NDK | Required (CMake builds the C++ code) |
| C++ Standard | C++17 |

---

## API Reference

### `useStockfish(options)`

The primary (and only) export of the library. A React hook that manages the Stockfish engine lifecycle.

```typescript
import { useStockfish } from '@udaychauhan/react-native-stockfish';
```

#### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `options` | `UseStockfishOptions` | Yes | Configuration object |

```typescript
type UseStockfishOptions = {
  onOutput?: (output: string) => void;  // Called when Stockfish writes to stdout
  onError?: (error: string) => void;    // Called when Stockfish writes to stderr
};
```

#### Return Value

Returns an object with three functions:

```typescript
{
  stockfishLoop: () => void;
  stopStockfish: () => void;
  sendCommandToStockfish: (command: string) => void;
}
```

---

### `stockfishLoop()`

Starts the Stockfish engine. This launches the main engine loop on a background thread. The engine will begin accepting UCI commands once started.

- **Calling multiple times** is safe — the hook tracks the running state internally and ignores duplicate calls.
- The engine runs until either `stopStockfish()` is called or the component unmounts.

```typescript
stockfishLoop();
```

---

### `stopStockfish()`

Stops the Stockfish engine gracefully. This:
1. Sends the `quit` command to the engine
2. Cancels output/error reader threads  
3. Stops polling timers (iOS)
4. Updates the internal running state

```typescript
stopStockfish();
```

> [!NOTE]
> This is automatically called when the component using `useStockfish` unmounts, via the hook's cleanup effect.

---

### `sendCommandToStockfish(command: string)`

Sends a UCI protocol command to the running engine.

- If the engine is not running, a warning is logged and the command is silently dropped.
- **Do not** include a trailing newline (`\n`) — the native layer handles line termination. *(Note: In some implementations, appending `\n` may be necessary if the native layer expects it. Refer to the example app.)*

```typescript
sendCommandToStockfish('uci');
sendCommandToStockfish('position fen rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
sendCommandToStockfish('go movetime 2000');
```

---

### `onOutput` Callback

Called each time the engine produces output. The native layer polls the engine's stdout at regular intervals (~15ms on Android, ~100ms on iOS) and emits each line as an event.

**Output can arrive as:**
- Complete lines (e.g., `"bestmove e2e4 ponder e7e5"`)
- Individual tokens or partial lines (implementation-dependent)

> [!TIP]
> For robust parsing, buffer incoming output and process complete lines. See the [example app](#full-working-example) for a buffering pattern.

```typescript
onOutput: (output: string) => {
  console.log('Stockfish says:', output);
  // Typical outputs:
  // "id name Stockfish 17"
  // "uciok"
  // "info depth 20 score cp 35 ..."
  // "bestmove e2e4 ponder e7e5"
}
```

---

### `onError` Callback

Called when the engine writes to stderr. This is less common but can include diagnostic messages.

```typescript
onError: (error: string) => {
  console.warn('Stockfish error:', error);
}
```

---

## UCI Protocol Primer

Stockfish communicates using the **Universal Chess Interface (UCI)** protocol. Here are the most important commands:

### Commands You Send (JS → Engine)

| Command | Description | Example |
|---|---|---|
| `uci` | Initialize UCI mode. Engine responds with `id`, `option`, and `uciok`. | `sendCommandToStockfish('uci')` |
| `isready` | Ping — engine responds with `readyok` when ready. | `sendCommandToStockfish('isready')` |
| `ucinewgame` | Reset internal state for a new game. | `sendCommandToStockfish('ucinewgame')` |
| `position fen <FEN>` | Set the board position using a FEN string. | `sendCommandToStockfish('position fen rnbq...')` |
| `position startpos moves <moves>` | Set position from starting position plus a sequence of moves. | `sendCommandToStockfish('position startpos moves e2e4 e7e5')` |
| `go movetime <ms>` | Search for the best move within a time limit (milliseconds). | `sendCommandToStockfish('go movetime 2000')` |
| `go depth <N>` | Search to a fixed depth. | `sendCommandToStockfish('go depth 15')` |
| `go infinite` | Search indefinitely until `stop` is sent. | `sendCommandToStockfish('go infinite')` |
| `stop` | Stop an ongoing search immediately. Engine responds with `bestmove`. | `sendCommandToStockfish('stop')` |
| `setoption name <name> value <value>` | Set engine options (threads, hash size, etc.). | `sendCommandToStockfish('setoption name Threads value 2')` |
| `quit` | Shut down the engine. *(Used internally by `stopStockfish()`.)* | — |

### Responses You Receive (Engine → JS via `onOutput`)

| Response | Description |
|---|---|
| `id name Stockfish 17` | Engine identification |
| `id author ...` | Author information |
| `option name <name> type <type> ...` | Available engine options |
| `uciok` | Sent after `uci` — confirms UCI mode is active |
| `readyok` | Sent after `isready` — confirms engine is ready |
| `info depth <N> score cp <centipawns> ...` | Search information (depth, evaluation, PV, etc.) |
| `info depth <N> score mate <N>` | Forced mate found |
| `bestmove <move> [ponder <move>]` | Best move found (in long algebraic notation, e.g., `e2e4`) |

---

## Usage Guide

### Basic Setup

```tsx
import { useEffect, useState, useCallback } from 'react';
import { useStockfish } from '@udaychauhan/react-native-stockfish';

function ChessScreen() {
  const [engineOutput, setEngineOutput] = useState<string[]>([]);
  
  const { stockfishLoop, stopStockfish, sendCommandToStockfish } = useStockfish({
    onOutput: useCallback((output: string) => {
      setEngineOutput(prev => [...prev, output]);
    }, []),
    onError: useCallback((error: string) => {
      console.warn('Engine error:', error);
    }, []),
  });

  // ... use stockfishLoop, sendCommandToStockfish, stopStockfish
}
```

> [!IMPORTANT]
> The `onOutput` and `onError` callbacks should be wrapped in `useCallback` to prevent unnecessary re-subscriptions. The hook's internal `useEffect` depends on these callbacks.

---

### Initializing the Engine

Start the engine and put it into UCI mode:

```tsx
useEffect(() => {
  // 1. Start the engine loop
  stockfishLoop();

  // 2. Give the engine a moment to initialize, then send UCI command
  const timer = setTimeout(() => {
    sendCommandToStockfish('uci');
  }, 800);

  // 3. Cleanup on unmount
  return () => {
    clearTimeout(timer);
    stopStockfish();
  };
}, [stockfishLoop, stopStockfish, sendCommandToStockfish]);
```

> [!TIP]
> The 800ms delay before sending `uci` ensures the native thread has started. In practice, you may also wait for `uciok` in the output before sending further commands.

---

### Analyzing a Position

To analyze a specific position:

```tsx
function analyzePosition(fen: string) {
  // Set the position
  sendCommandToStockfish(`position fen ${fen}`);
  
  // Search to depth 20
  sendCommandToStockfish('go depth 20');
}

// In your onOutput handler, parse the info lines:
onOutput: useCallback((output: string) => {
  if (output.includes('score cp')) {
    const match = output.match(/score cp (-?\d+)/);
    if (match) {
      const centipawns = parseInt(match[1], 10);
      const evaluation = (centipawns / 100).toFixed(2);
      console.log(`Evaluation: ${evaluation}`);
    }
  }
  
  if (output.startsWith('bestmove')) {
    const parts = output.split(/\s+/);
    const bestMove = parts[1]; // e.g., "e2e4"
    console.log(`Best move: ${bestMove}`);
  }
}, [])
```

---

### Playing Against the Engine

A typical "play vs engine" flow:

```tsx
// After the player makes a move, ask the engine to respond:
function onPlayerMove(newFen: string) {
  // Tell the engine the current position
  sendCommandToStockfish(`position fen ${newFen}`);
  
  // Ask it to find the best move within 1.5 seconds
  sendCommandToStockfish('go movetime 1500');
}

// In your onOutput handler, detect the engine's chosen move:
onOutput: useCallback((output: string) => {
  if (output.startsWith('bestmove')) {
    const parts = output.split(/\s+/);
    const engineMove = parts[1]; // Long algebraic: "g8f6"
    
    if (engineMove && engineMove !== '(none)') {
      // Parse: first 2 chars = origin, next 2 = destination, optional 5th = promotion
      const from = engineMove.substring(0, 2); // "g8"
      const to   = engineMove.substring(2, 4); // "f6"
      const promo = engineMove.length > 4 ? engineMove[4] : null; // "q" for queen
      
      // Apply the move to your board state
      applyEngineMove(from, to, promo);
    }
  }
}, [])
```

---

### Stopping & Cleanup

```tsx
// Stop an ongoing search (engine will respond with bestmove)
sendCommandToStockfish('stop');

// Start a new game (resets engine's internal hash tables, etc.)
sendCommandToStockfish('ucinewgame');

// Shut down the engine entirely
stopStockfish();
```

The hook automatically calls `stopStockfish()` and unsubscribes from events when your component unmounts.

---

## Full Working Example

The library ships with a comprehensive example app at `example/src/App.tsx`. It demonstrates:

- **Interactive chessboard UI** with unicode piece rendering
- **FEN management** (board ↔ FEN conversion, castling rights, en passant tracking)  
- **Human vs Engine gameplay** (white = player, black = Stockfish)
- **Output buffering** pattern to handle fragmented engine output
- **Live evaluation display** (centipawn and mate scores)
- **Communication log** showing all UCI messages sent/received

### Key Patterns from the Example

#### 1. Output Buffering

Engine output may arrive in fragments. The example uses a buffer ref:

```tsx
const outputBufferRef = useRef('');

onOutput: useCallback((output: string) => {
  outputBufferRef.current += output;
  
  const lines = outputBufferRef.current.split('\n');
  
  // Process all complete lines
  if (lines.length > 1) {
    for (let i = 0; i < lines.length - 1; i++) {
      processLine(lines[i].trim());
    }
    // Keep the incomplete last segment in the buffer
    outputBufferRef.current = lines[lines.length - 1];
  }
}, [])
```

#### 2. Avoiding Stale Closures

The example uses a ref to hold `sendCommandToStockfish` so that callbacks created in earlier renders still have access to the current version:

```tsx
const sendCmdRef = useRef<(cmd: string) => void>(() => {});

useEffect(() => {
  sendCmdRef.current = sendCommandToStockfish;
}, [sendCommandToStockfish]);

// In callbacks, use sendCmdRef.current instead of sendCommandToStockfish
```

#### 3. Move Format

Stockfish uses **long algebraic notation** for moves:
- Normal: `e2e4`, `g1f3`
- Promotion: `e7e8q` (5th char = promotion piece: `q`, `r`, `b`, `n`)
- Castling: `e1g1` (king-side), `e1c1` (queen-side)

---

## Platform Internals

### How It Works (High-Level)

Stockfish is designed as a standalone CLI program that reads from `cin` and writes to `cout`. To embed it in a mobile app:

1. **Stream Redirection**: The `FakeStream` class replaces `cin`, `cout`, and `cerr` with thread-safe queued streams (`fakein`, `fakeout`, `fakeerr`)
2. **Entry Point Rename**: Stockfish's `main()` is renamed to `stockfish_core()` to avoid symbol conflicts
3. **Bridge Functions**: `stockfish_stdin_write()`, `stockfish_stdout_read()`, and `stockfish_stderr_read()` provide the C API for reading/writing these fake streams
4. **Native Module**: Platform-specific code (Kotlin/ObjC) runs Stockfish on a background thread, polls the output streams, and emits events to JavaScript

---

### Android

| File | Role |
|---|---|
| `ReactNativeStockfishModule.kt` | TurboModule implementation — starts engine via coroutines, polls output, emits events |
| `ReactNativeStockfishPackage.kt` | Package registration for the TurboModule |
| `cpp-adapter.cpp` | JNI bridge between Kotlin and C++ bridge functions |
| `CMakeLists.txt` | CMake build config — compiles Stockfish + bridge, downloads NNUE files |

**Threading Model (Android):**
- `mainCoroutineScope` — runs `stockfish_core()` on `Dispatchers.Default`
- `outputReaderCoroutineScope` — polls `stdoutRead()` in a tight loop with 15ms delay
- `errorReaderCoroutineScope` — polls `stderrRead()` similarly
- Events are emitted via `RCTDeviceEventEmitter`

---

### iOS

| File | Role |
|---|---|
| `ReactNativeStockfish.mm` | Objective-C++ native module — manages NSThread and dispatch timers |
| `ReactNativeStockfish.h` | Header — extends `RCTEventEmitter` |
| `ReactNativeStockfish.podspec` | CocoaPods spec — includes NNUE download script |

**Threading Model (iOS):**
- `stockfishThread` — an `NSThread` that runs `stockfish_main()` 
- `stdoutTimer` — a GCD dispatch timer on a serial queue, fires every 100ms to read stdout
- `stderrTimer` — same pattern for stderr
- Events are dispatched to the main queue via `dispatch_async`

---

### C++ Bridge Layer

```
cpp/
├── react-native-stockfish.h     ← Public C++ API (4 functions)
├── react-native-stockfish.cpp   ← Implementation using FakeStreams
└── stockfish/
    ├── src/                     ← Stockfish 17 source code (modified)
    └── fixes/
        ├── fixes.h              ← Master include
        ├── stream_fix.h/.cpp    ← FakeStream class
        └── small_fixes.h/.cpp   ← Platform-specific patches
```

**Bridge Functions:**

```cpp
namespace reactnativestockfish {
  int stockfish_main();                        // Starts engine (blocking)
  ssize_t stockfish_stdin_write(const char*);  // Write command to engine
  char* stockfish_stdout_read();               // Read line from engine (blocking)
  char* stockfish_stderr_read();               // Read error from engine (blocking)
}
```

---

### Stream Redirection (FakeStream)

The `FakeStream` class provides a thread-safe, queue-based replacement for C++ standard streams:

```
cout, cin, cerr  →  replaced in Stockfish source with  →  fakeout, fakein, fakeerr
endl             →  replaced with                      →  fakeendl
```

Key properties:
- **Thread-safe**: Uses `std::mutex` and `std::condition_variable`
- **Blocking reads**: `operator>>` blocks until data is available or the stream is closed
- **Non-blocking try**: `try_get_line()` returns `false` immediately if queue is empty
- **Closeable**: `close()` unblocks any waiting readers and marks the stream as done

---

## NNUE Neural Network Files

Stockfish 17 uses two NNUE evaluation files:

| File | Size | Purpose |
|---|---|---|
| `nn-1111cefa1111.nnue` | ~71 MB | Large network (primary evaluation) |
| `nn-37f18f62d772.nnue` | ~3.4 MB | Small network (fast evaluation for positions with few pieces) |

These are automatically downloaded during the build:
- **Android**: CMake downloads them via `file(DOWNLOAD ...)` 
- **iOS**: A CocoaPods script phase uses `curl`

The names come from `cpp/stockfish/src/evaluate.h`. If you upgrade Stockfish, update the names in:
1. `android/CMakeLists.txt`
2. `ReactNativeStockfish.podspec`

---

## Upgrading Stockfish Sources

To upgrade to a newer version of Stockfish:

1. **Copy sources**: Create `cpp/stockfish/` and copy the `src/` folder from the new Stockfish release
2. **Rename entry point**: In `stockfish/src/main.cpp`, rename `main` → `stockfish_core`
3. **Apply stream redirection**:
   - Copy `cpp/fixes/` into `cpp/stockfish/`
   - Replace all `cout` → `fakeout`, `cin` → `fakein`, `cerr` → `fakeerr`
   - Replace all `endl` → `fakeendl`
   - Replace `cout.rdbuf()` → `fakeout.rdbuf()`
   - **Do not** replace `sync_cout` occurrences
   - Add `#include "../fixes/fixes.h"` (adjust path) in all modified files
4. **Update sync macros** in `misc.h`:
   ```cpp
   // Change:
   #define sync_cout std::cout << IO_LOCK
   #define sync_endl std::endl << IO_UNLOCK
   // To:
   #define sync_cout fakeout << IO_LOCK
   #define sync_endl fakeendl << IO_UNLOCK
   ```
   Add `#include "../../fixes/fixes.h"` in `misc.h`
5. **Update NNUE filenames** (from `evaluate.h`) in:
   - `android/CMakeLists.txt`
   - `ReactNativeStockfish.podspec`

---

## Troubleshooting

### Engine Not Starting

| Symptom | Solution |
|---|---|
| `ReactNativeStockfish native module is not linked` | Run `pod install` on iOS. On Android, ensure the native build completes. |
| No output after `stockfishLoop()` | Add a delay (500-1000ms) before sending the first command. The native thread needs time to start. |
| Commands are ignored | Ensure `stockfishLoop()` was called first. Check for the console warning `"Stockfish is not running"`. |

### Build Issues

| Symptom | Solution |
|---|---|
| NNUE download fails | Check internet connectivity. The NNUE files are downloaded from `tests.stockfishchess.org` during build. |
| C++ compilation errors | Ensure your toolchain supports C++17. Check `CMakeLists.txt` and podspec have `c++17` configured. |
| JNI symbol not found | Verify `System.loadLibrary("react-native-stockfish")` matches the library name in `CMakeLists.txt`. |

### Runtime Issues

| Symptom | Solution |
|---|---|
| Fragmented output | Buffer incoming output and parse complete lines (split by `\n`). See [Output Buffering](#1-output-buffering). |
| `bestmove (none)` | The engine has no legal moves — the game is over (checkmate or stalemate). |
| Engine doesn't respond to `go` | Ensure you sent a `position` command first. The engine needs a position before searching. |
| Stale closures in callbacks | Use refs (`useRef`) to hold the latest `sendCommandToStockfish` function. |
| Multiple engines running | The hook prevents duplicate starts, but avoid mounting multiple components that each call `useStockfish`. |

### Common Engine Options

Set these after receiving `uciok`:

```typescript
// Adjust hash table size (MB) — higher = stronger but more memory
sendCommandToStockfish('setoption name Hash value 64');

// Set number of search threads
sendCommandToStockfish('setoption name Threads value 2');

// Limit engine strength (Elo-scaled, 1320 to 3190)
sendCommandToStockfish('setoption name UCI_LimitStrength value true');
sendCommandToStockfish('setoption name UCI_Elo value 1500');

// Enable/disable NNUE evaluation
sendCommandToStockfish('setoption name Use NNUE value true');
```

---

## Development Workflow

The project uses **Yarn workspaces** as a monorepo:

```
ReactNativeStockfish/
├── src/                  ← Library source (TypeScript)
├── android/              ← Android native code (Kotlin + C++)
├── ios/                  ← iOS native code (Objective-C++)
├── cpp/                  ← Shared C++ code + Stockfish sources
└── example/              ← Example React Native app
```

### Common Commands

```bash
# Install dependencies
yarn

# Start Metro bundler for the example app
yarn example start

# Run example on Android
yarn example android

# Run example on iOS
yarn example ios

# Type-check
yarn typecheck

# Lint
yarn lint

# Run tests
yarn test

# Build the library for publishing
yarn prepare

# Publish a new version
yarn release
```

> [!NOTE]
> JavaScript changes to the library reflect immediately in the example app (via Yarn workspaces symlink). Native code changes (C++, Kotlin, ObjC) require a full rebuild.
