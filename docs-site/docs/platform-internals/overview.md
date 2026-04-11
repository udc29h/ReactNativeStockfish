---
sidebar_position: 1
title: How It Works
---

# How It Works

This page explains the high-level architecture of how Stockfish is embedded and communicates within a React Native app.

## The Challenge

Stockfish is designed as a standalone CLI program:
- It reads commands from `cin` (standard input)
- It writes output to `cout` (standard output)
- It writes errors to `cerr` (standard error)

To embed it in a mobile app, we need to:
1. **Redirect standard streams** — Replace `cin`/`cout`/`cerr` with thread-safe queued streams
2. **Rename the entry point** — Change `main()` to `stockfish_core()` to avoid symbol conflicts
3. **Run on a background thread** — The engine's main loop is blocking
4. **Bridge to JavaScript** — Poll the output streams and emit events

## Stream Redirection

The `FakeStream` class provides a thread-safe, queue-based replacement for C++ standard streams:

```
Stockfish source code modifications:
  cout  →  fakeout
  cin   →  fakein
  cerr  →  fakeerr
  endl  →  fakeendl
```

Each `FakeStream` uses:
- `std::queue<std::string>` — buffered message queue
- `std::mutex` — thread-safe access
- `std::condition_variable` — blocking reads wait for data
- `close()` — unblocks readers and signals shutdown

## The Four Bridge Functions

```cpp
namespace reactnativestockfish {
  // 1. Start the engine (blocking — runs on background thread)
  int stockfish_main();

  // 2. Send a command to the engine (writes to fakein)
  ssize_t stockfish_stdin_write(const char* data);

  // 3. Read output from the engine (reads from fakeout, blocking)
  char* stockfish_stdout_read();

  // 4. Read errors from the engine (reads from fakeerr, blocking)
  char* stockfish_stderr_read();
}
```

## Native Module Integration

Both Android and iOS follow the same pattern:

```mermaid
graph LR
    A[JS: sendCommandToStockfish] -->|TurboModule| B[Native Module]
    B -->|"stockfish_stdin_write()"| C[fakein stream]
    C --> D[Stockfish Engine]
    D --> E[fakeout stream]
    E -->|"stockfish_stdout_read()"| F[Polling Loop]
    F -->|NativeEventEmitter| G["JS: onOutput callback"]
```

1. **Engine thread**: Runs `stockfish_main()` in the background
2. **Output reader**: Polls `stockfish_stdout_read()` in a loop, emitting events for each line
3. **Error reader**: Same pattern for `stockfish_stderr_read()`
4. **Command sender**: Calls `stockfish_stdin_write()` directly (synchronous)
