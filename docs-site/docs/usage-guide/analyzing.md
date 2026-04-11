---
sidebar_position: 2
title: Analyzing Positions
---

# Analyzing Positions

Use Stockfish to evaluate any chess position and find the best moves.

## Fixed Depth Analysis

Search to a specific depth (higher = stronger but slower):

```tsx
function analyzePosition(fen: string) {
  sendCommandToStockfish(`position fen ${fen}`);
  sendCommandToStockfish('go depth 20');
}
```

## Timed Analysis

Search for a fixed amount of time:

```tsx
function analyzeWithTimeLimit(fen: string, timeMs: number) {
  sendCommandToStockfish(`position fen ${fen}`);
  sendCommandToStockfish(`go movetime ${timeMs}`);
}

// Search for 3 seconds
analyzeWithTimeLimit('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 3000);
```

## Infinite Analysis

Start an open-ended analysis that runs until you stop it:

```tsx
// Start analyzing
sendCommandToStockfish(`position fen ${fen}`);
sendCommandToStockfish('go infinite');

// ... later, when you want results:
sendCommandToStockfish('stop');
// Engine will respond with bestmove
```

## Parsing Evaluation

The engine sends evaluation info during the search. Parse it in `onOutput`:

```tsx
onOutput: useCallback((output: string) => {
  // Centipawn evaluation (e.g., +0.35 = slightly better for white)
  if (output.includes('score cp')) {
    const match = output.match(/score cp (-?\d+)/);
    if (match) {
      const centipawns = parseInt(match[1], 10);
      const evaluation = (centipawns / 100).toFixed(2);
      console.log(`Evaluation: ${centipawns > 0 ? '+' : ''}${evaluation}`);
    }
  }

  // Mate evaluation (e.g., M3 = mate in 3 moves)
  if (output.includes('score mate')) {
    const match = output.match(/score mate (-?\d+)/);
    if (match) {
      const movesToMate = parseInt(match[1], 10);
      console.log(`Mate in ${Math.abs(movesToMate)} (${movesToMate > 0 ? 'winning' : 'losing'})`);
    }
  }

  // Best move result
  if (output.startsWith('bestmove')) {
    const parts = output.split(/\s+/);
    const bestMove = parts[1];
    console.log(`Best move: ${bestMove}`);
  }
}, [])
```

## Understanding Info Lines

During a search, the engine outputs `info` lines with various data:

```
info depth 20 seldepth 28 multipv 1 score cp 35 nodes 1234567 nps 2500000 
     hashfull 450 tbhits 0 time 494 pv e2e4 e7e5 g1f3 b8c6
```

| Field | Meaning |
|---|---|
| `depth` | Search depth reached |
| `seldepth` | Selective search depth |
| `score cp <N>` | Evaluation in centipawns (positive = good for side to move) |
| `score mate <N>` | Forced mate in N moves |
| `nodes` | Number of positions evaluated |
| `nps` | Nodes per second |
| `time` | Time spent searching (ms) |
| `pv` | Principal variation (best line of play) |

## Multi-PV Analysis

To get multiple best move candidates:

```tsx
// Get top 3 lines
sendCommandToStockfish('setoption name MultiPV value 3');
sendCommandToStockfish(`position fen ${fen}`);
sendCommandToStockfish('go depth 20');

// Parse multipv field in info lines to distinguish lines
```
