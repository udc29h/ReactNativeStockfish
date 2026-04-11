---
sidebar_position: 3
title: API Reference
---

# API Reference

The library exports a single React hook: `useStockfish`.

## `useStockfish(options)`

```typescript
import { useStockfish } from '@udaychauhan/react-native-stockfish';
```

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `options` | `UseStockfishOptions` | Yes | Configuration object |

```typescript
type UseStockfishOptions = {
  onOutput?: (output: string) => void;  // Called when Stockfish writes to stdout
  onError?: (error: string) => void;    // Called when Stockfish writes to stderr
};
```

### Return Value

Returns an object with three functions:

```typescript
{
  stockfishLoop: () => void;
  stopStockfish: () => void;
  sendCommandToStockfish: (command: string) => void;
}
```

---

## `stockfishLoop()`

Starts the Stockfish engine. This launches the main engine loop on a background thread. The engine will begin accepting UCI commands once started.

- **Calling multiple times** is safe — the hook tracks the running state internally and ignores duplicate calls.
- The engine runs until either `stopStockfish()` is called or the component unmounts.

```typescript
stockfishLoop();
```

---

## `stopStockfish()`

Stops the Stockfish engine gracefully. This:
1. Sends the `quit` command to the engine
2. Cancels output/error reader threads
3. Stops polling timers (iOS)
4. Updates the internal running state

```typescript
stopStockfish();
```

:::note
This is automatically called when the component using `useStockfish` unmounts, via the hook's cleanup effect. You don't need to call it manually unless you want to stop the engine before unmount.
:::

---

## `sendCommandToStockfish(command)`

Sends a UCI protocol command to the running engine.

- If the engine is not running, a warning is logged and the command is silently dropped.
- Commands are standard UCI protocol strings.

```typescript
sendCommandToStockfish('uci');
sendCommandToStockfish('position fen rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
sendCommandToStockfish('go movetime 2000');
```

| Parameter | Type | Description |
|---|---|---|
| `command` | `string` | A UCI protocol command |

---

## `onOutput` Callback

Called each time the engine produces output. The native layer polls the engine's stdout at regular intervals (~15ms on Android, ~100ms on iOS) and emits each line as an event.

**Output can arrive as:**
- Complete lines (e.g., `"bestmove e2e4 ponder e7e5"`)
- Individual tokens or partial lines (implementation-dependent)

:::tip
For robust parsing, buffer incoming output and process complete lines. See the [Output Buffering](/docs/usage-guide/output-buffering) pattern.
:::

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

## `onError` Callback

Called when the engine writes to stderr. This is less common but can include diagnostic messages.

```typescript
onError: (error: string) => {
  console.warn('Stockfish error:', error);
}
```

---

## Hook Lifecycle

```mermaid
sequenceDiagram
    participant Component
    participant Hook as useStockfish
    participant Native as Native Module
    participant Engine as Stockfish

    Component->>Hook: useStockfish({ onOutput, onError })
    Note over Hook: Subscribes to events
    Component->>Hook: stockfishLoop()
    Hook->>Native: stockfishLoop()
    Native->>Engine: Start on background thread
    Note over Native: Start polling stdout/stderr
    
    Component->>Hook: sendCommandToStockfish("uci")
    Hook->>Native: sendCommandToStockfish("uci")
    Native->>Engine: Write to stdin
    Engine-->>Native: "uciok" (via stdout)
    Native-->>Hook: Event: "stockfish-output"
    Hook-->>Component: onOutput("uciok")
    
    Component->>Hook: stopStockfish()
    Hook->>Native: stopStockfish()
    Native->>Engine: "quit" command
    Note over Native: Cancel readers/timers
    Note over Hook: Cleanup subscriptions
```
