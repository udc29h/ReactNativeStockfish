---
sidebar_position: 3
title: iOS
---

# iOS Internals

## Architecture

| File | Role |
|---|---|
| `ReactNativeStockfish.mm` | Objective-C++ native module — manages NSThread and dispatch timers |
| `ReactNativeStockfish.h` | Header — extends `RCTEventEmitter` |
| `ReactNativeStockfish.podspec` | CocoaPods spec — includes source files and NNUE download script |

## Threading Model

The iOS module uses **NSThread** for the engine and **GCD dispatch timers** for polling:

```mermaid
graph TB
    subgraph "Threads & Timers"
        A["stockfishThread (NSThread)"]
        B["stdoutTimer (GCD, 100ms)"]
        C["stderrTimer (GCD, 100ms)"]
    end

    A -->|"stockfish_main()"| D[Stockfish Engine]
    B -->|"stockfish_stdout_read()"| E["Main Queue → sendEvent 'stockfish-output'"]
    C -->|"stockfish_stderr_read()"| F["Main Queue → sendEvent 'stockfish-error'"]
```

- **Engine thread**: An `NSThread` running `stockfish_main()` in an `@autoreleasepool`
- **Stdout timer**: GCD dispatch timer on a serial queue (`com.reactnativestockfish.stdout`), fires every 100ms
- **Stderr timer**: Same pattern on queue `com.reactnativestockfish.stderr`

## Event Emission

Events are dispatched to the main queue before being sent to JavaScript:

```objc
dispatch_async(dispatch_get_main_queue(), ^{
    [self sendEventWithName:@"stockfish-output" body:@(output)];
});
```

Supported events:
- `stockfish-output` — engine stdout
- `stockfish-error` — engine stderr

## NNUE Download

The podspec includes a **script phase** that runs before compilation:

```bash
NNUE_NAME_BIG="nn-1111cefa1111.nnue"
NNUE_NAME_SMALL="nn-37f18f62d772.nnue"
DOWNLOAD_BASE_URL="https://tests.stockfishchess.org/api/nn"

curl -L -o "$STOCKFISH_SOURCES_DIR/$NNUE_NAME_BIG" "$DOWNLOAD_BASE_URL/$NNUE_NAME_BIG"
curl -L -o "$STOCKFISH_SOURCES_DIR/$NNUE_NAME_SMALL" "$DOWNLOAD_BASE_URL/$NNUE_NAME_SMALL"
```

## Stopping

When `stopStockfish` is called:
1. **Timers are cancelled** (`dispatch_source_cancel`)
2. A `quit\n` command is sent to the engine via `stockfish_stdin_write`
3. The `stockfishThread` is cancelled and set to nil
4. Guard flag `shouldStopStockfish` is set

## Deallocation

The module automatically stops the engine in `dealloc`:

```objc
- (void)dealloc {
    [self stopStockfish];
}
```
