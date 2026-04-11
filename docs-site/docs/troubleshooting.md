---
sidebar_position: 9
title: Troubleshooting
---

# Troubleshooting

## Engine Not Starting

| Symptom | Solution |
|---|---|
| `ReactNativeStockfish native module is not linked` | Run `pod install` on iOS. On Android, ensure the native build completes. |
| No output after `stockfishLoop()` | Add a delay (500–1000ms) before sending the first command. The native thread needs time to start. |
| Commands are ignored | Ensure `stockfishLoop()` was called first. Check for the console warning `"Stockfish is not running"`. |

## Build Issues

| Symptom | Solution |
|---|---|
| NNUE download fails | Check internet connectivity. The files are downloaded from `tests.stockfishchess.org`. |
| C++ compilation errors | Ensure your toolchain supports C++17. Check CMakeLists.txt / podspec. |
| JNI symbol not found | Verify `System.loadLibrary("react-native-stockfish")` matches the library name in CMakeLists.txt. |
| Pod install fails | Delete `ios/Pods` and `ios/Podfile.lock`, then re-run `pod install`. |

## Runtime Issues

| Symptom | Solution |
|---|---|
| Fragmented output | Buffer incoming output and parse complete lines. See [Output Buffering](/docs/usage-guide/output-buffering). |
| `bestmove (none)` | The engine has no legal moves — the game is over (checkmate or stalemate). |
| Engine doesn't respond to `go` | Ensure you sent a `position` command first. The engine needs a position before searching. |
| Stale closures in callbacks | Use `useRef` to hold the latest function references. See [Output Buffering](/docs/usage-guide/output-buffering#avoiding-stale-closures). |
| Multiple engines running | Avoid mounting multiple components that each call `useStockfish`. The engine is a singleton. |
| App crashes on stop | Ensure you're not sending commands after `stopStockfish()` is called. |

## Common Mistakes

### Forgetting to wait for engine startup

```tsx
// ❌ Bad — engine hasn't started yet
stockfishLoop();
sendCommandToStockfish('uci'); // May not work!

// ✅ Good — wait for engine to start
stockfishLoop();
setTimeout(() => sendCommandToStockfish('uci'), 800);
```

### Sending position without FEN

```tsx
// ❌ Bad — no position set, engine may use stale position
sendCommandToStockfish('go depth 20');

// ✅ Good — always set position before searching
sendCommandToStockfish(`position fen ${fen}`);
sendCommandToStockfish('go depth 20');
```

### Not handling component unmount

```tsx
// ❌ Bad — engine keeps running after navigation
useEffect(() => {
  stockfishLoop();
}, []);

// ✅ Good — cleanup on unmount
useEffect(() => {
  stockfishLoop();
  return () => stopStockfish();
}, [stockfishLoop, stopStockfish]);
```

### Creating unstable callback references

```tsx
// ❌ Bad — new callback every render causes re-subscription
const { ... } = useStockfish({
  onOutput: (output) => { /* ... */ },
});

// ✅ Good — stable reference with useCallback
const { ... } = useStockfish({
  onOutput: useCallback((output) => { /* ... */ }, []),
});
```
