---
sidebar_position: 1
slug: /
title: Overview
---

# @udaychauhan/react-native-stockfish

> **Version**: 0.3.3 · **Stockfish Engine**: 17 · **Architecture**: React Native TurboModule (New Architecture)  
> **Platforms**: Android & iOS · **License**: MIT

## What is this library?

`@udaychauhan/react-native-stockfish` is a React Native library that embeds the **Stockfish 17** chess engine directly into your mobile application. It exposes a simple React hook — `useStockfish` — that lets you:

- **Start and stop** the Stockfish engine
- **Send UCI commands** to the engine (positions, analysis, move searches, etc.)
- **Receive engine output** via event callbacks (best moves, evaluations, info lines)

The engine runs as native C++ code on the device, compiled from the official Stockfish sources with NNUE neural network evaluation. Communication between JavaScript and the engine happens through a TurboModule bridge with custom stream redirection.

## Architecture

```mermaid
graph TB
    subgraph "JavaScript Layer"
        A["useStockfish Hook"]
        B["NativeReactNativeStockfish - TurboModule Spec"]
        C["NativeEventEmitter"]
    end

    subgraph "Native Bridge"
        D["Android: ReactNativeStockfishModule.kt / iOS: ReactNativeStockfish.mm"]
        E["JNI Adapter / ObjC++ Bridge"]
    end

    subgraph "C++ Core"
        F["react-native-stockfish.cpp"]
        G["FakeStream - stdin/stdout/stderr redirection"]
        H["Stockfish 17 Engine"]
        I["NNUE Files"]
    end

    A -->|"stockfishLoop / sendCommand / stop"| B
    B -->|TurboModule| D
    C -->|"stockfish-output / stockfish-error"| A
    D -->|Events| C
    D --> E
    E --> F
    F -->|"fakein"| G
    G -->|"fakeout"| F
    G <-->|"redirected streams"| H
    H --> I
```

### Data Flow

1. **JS → Engine**: `sendCommandToStockfish("uci")` → TurboModule → Native Module → JNI/ObjC → `stockfish_stdin_write()` → `fakein` stream → Stockfish reads it as stdin
2. **Engine → JS**: Stockfish writes to `cout` (redirected to `fakeout`) → Native polling loop reads via `stockfish_stdout_read()` → NativeEventEmitter emits `"stockfish-output"` → `onOutput` callback fires in JS

## Quick Start

```tsx
import { useEffect, useCallback } from 'react';
import { useStockfish } from '@udaychauhan/react-native-stockfish';

function ChessScreen() {
  const { stockfishLoop, stopStockfish, sendCommandToStockfish } = useStockfish({
    onOutput: useCallback((output) => {
      console.log('Engine:', output);
    }, []),
  });

  useEffect(() => {
    stockfishLoop();
    const timer = setTimeout(() => sendCommandToStockfish('uci'), 800);
    return () => { clearTimeout(timer); stopStockfish(); };
  }, [stockfishLoop, stopStockfish, sendCommandToStockfish]);

  return (/* your chess UI */);
}
```
