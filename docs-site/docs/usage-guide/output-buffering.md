---
sidebar_position: 4
title: Output Buffering
---

# Output Buffering

Engine output may arrive in fragments — partial lines, individual tokens, or multiple lines at once. This page explains how to handle this robustly.

## The Problem

The native layer polls Stockfish's stdout at regular intervals. Depending on timing, you might receive:

```
// Ideal: complete lines
"info depth 15 score cp 35 nodes 123456 pv e2e4 e7e5"
"bestmove e2e4 ponder e7e5"

// Reality: sometimes fragmented
"info depth 15 score cp"
" 35 nodes 123456 pv e2e4 e7e5"
"bestmove"
" e2e4"
" ponder e7e5"
```

## The Solution: Buffer and Split

Use a `useRef` to buffer incoming output and process complete lines:

```tsx
const outputBufferRef = useRef('');

const { stockfishLoop, stopStockfish, sendCommandToStockfish } = useStockfish({
  onOutput: useCallback((output: string) => {
    if (!output) return;
    
    // Append to buffer
    outputBufferRef.current += output;
    
    // Split by newlines
    const lines = outputBufferRef.current.split('\n');
    
    // Process all complete lines (all but the last segment)
    if (lines.length > 1) {
      for (let i = 0; i < lines.length - 1; i++) {
        const line = lines[i].trim();
        if (line) {
          processCompleteLine(line);
        }
      }
      // Keep the incomplete last segment in the buffer
      outputBufferRef.current = lines[lines.length - 1];
    }
    
    // Handle the remaining buffer (for word-by-word output)
    const remaining = outputBufferRef.current.trim();
    if (remaining && remaining.startsWith('bestmove')) {
      // bestmove can come as a complete line without trailing newline
      processCompleteLine(remaining);
      outputBufferRef.current = '';
    }
  }, []),
});

function processCompleteLine(line: string) {
  console.log('Complete line:', line);
  
  if (line === 'uciok') {
    // Engine is ready for UCI commands
  }
  
  if (line === 'readyok') {
    // Engine is ready for the next command
  }
  
  if (line.includes('score cp')) {
    // Parse evaluation
  }
  
  if (line.startsWith('bestmove')) {
    const parts = line.split(/\s+/);
    const move = parts[1];
    // Handle the best move
  }
}
```

## Handling Word-by-Word Output

On some platforms, `bestmove` and the actual move may arrive as separate events:

```tsx
const waitingForBestMoveRef = useRef(false);

function processToken(token: string) {
  // If we're waiting for the move after "bestmove" token
  if (waitingForBestMoveRef.current) {
    if (token === 'ponder') return; // Skip "ponder" keyword
    waitingForBestMoveRef.current = false;
    
    if (token !== '(none)') {
      handleEngineMove(token);
    }
    return;
  }
  
  if (token.startsWith('bestmove')) {
    const parts = token.split(/\s+/);
    if (parts[1] && parts[1] !== '') {
      // Full line: "bestmove g8f6"
      handleEngineMove(parts[1]);
    } else {
      // Just "bestmove" alone — wait for next token
      waitingForBestMoveRef.current = true;
    }
  }
}
```

## Avoiding Stale Closures

Since the `onOutput` callback is wrapped in `useCallback` with an empty dependency array, it won't have access to the latest state or props. Use refs for values that need to be current:

```tsx
const sendCmdRef = useRef<(cmd: string) => void>(() => {});

// Keep the ref in sync
useEffect(() => {
  sendCmdRef.current = sendCommandToStockfish;
}, [sendCommandToStockfish]);

// In callbacks, use the ref instead of the function directly
const askEngineToMove = useCallback(() => {
  sendCmdRef.current(`position fen ${getCurrentFen()}`);
  sendCmdRef.current('go movetime 1500');
}, []);
```

:::tip
The example app (`example/src/App.tsx`) demonstrates all of these patterns working together in a full chess game implementation.
:::
