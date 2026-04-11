---
sidebar_position: 1
title: Basic Setup
---

# Basic Setup

This guide shows you how to set up the Stockfish hook in your React component.

## Minimal Example

```tsx
import { useEffect, useState, useCallback } from 'react';
import { View, Text } from 'react-native';
import { useStockfish } from '@udaychauhan/react-native-stockfish';

function ChessScreen() {
  const [engineReady, setEngineReady] = useState(false);
  const [engineOutput, setEngineOutput] = useState<string[]>([]);

  const { stockfishLoop, stopStockfish, sendCommandToStockfish } = useStockfish({
    onOutput: useCallback((output: string) => {
      setEngineOutput(prev => [...prev.slice(-50), output]);

      // Detect when UCI initialization is complete
      if (output.includes('uciok')) {
        setEngineReady(true);
      }
    }, []),
    onError: useCallback((error: string) => {
      console.warn('Engine error:', error);
    }, []),
  });

  useEffect(() => {
    // Start the engine
    stockfishLoop();

    // Give the native thread time to start, then initialize UCI
    const timer = setTimeout(() => {
      sendCommandToStockfish('uci');
    }, 800);

    // Cleanup on unmount
    return () => {
      clearTimeout(timer);
      stopStockfish();
    };
  }, [stockfishLoop, stopStockfish, sendCommandToStockfish]);

  return (
    <View>
      <Text>{engineReady ? '✅ Engine Ready' : '⏳ Starting...'}</Text>
      {engineOutput.map((line, i) => (
        <Text key={i} style={{ fontFamily: 'monospace', fontSize: 10 }}>{line}</Text>
      ))}
    </View>
  );
}
```

## Key Points

### 1. Wrap callbacks in `useCallback`

The `onOutput` and `onError` callbacks should be wrapped in `useCallback` to prevent unnecessary re-subscriptions. The hook's internal `useEffect` depends on these callbacks.

```tsx
// ✅ Good — stable reference
onOutput: useCallback((output: string) => {
  // ...
}, [])

// ❌ Bad — creates a new function every render
onOutput: (output: string) => {
  // ...
}
```

### 2. Add a startup delay

The native thread needs a moment to start before it can accept commands. Use a `setTimeout` of 500–1000ms before sending the first command.

### 3. Cleanup is automatic

The hook automatically stops the engine and unsubscribes from events when your component unmounts. You don't need to manually call `stopStockfish()` in the cleanup function, but it's good practice to include it.

### 4. One engine per app

Avoid mounting multiple components that each call `useStockfish`. The Stockfish engine is a singleton — only one instance should run at a time.
