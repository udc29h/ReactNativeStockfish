---
sidebar_position: 3
title: Playing Against the Engine
---

# Playing Against the Engine

Build a "Player vs Computer" chess game using Stockfish.

## Flow Overview

```mermaid
sequenceDiagram
    participant Player
    participant App as Your App
    participant SF as Stockfish

    Player->>App: Makes a move (e.g., e2-e4)
    App->>App: Update board state
    App->>App: Generate FEN from new position
    App->>SF: position fen <new FEN>
    App->>SF: go movetime 1500
    SF-->>App: info depth ... score cp ...
    SF-->>App: bestmove g8f6
    App->>App: Parse bestmove
    App->>App: Apply engine move to board
    App-->>Player: Board updates with engine's move
```

## Implementation

### 1. After the player moves, ask the engine to respond

```tsx
const askStockfishToMove = useCallback((fen: string) => {
  // Set the current position
  sendCommandToStockfish(`position fen ${fen}`);
  
  // Ask for best move within 1.5 seconds
  sendCommandToStockfish('go movetime 1500');
  
  setThinking(true);
}, [sendCommandToStockfish]);
```

### 2. Detect the engine's move in `onOutput`

```tsx
onOutput: useCallback((output: string) => {
  if (output.startsWith('bestmove')) {
    const parts = output.split(/\s+/);
    const engineMove = parts[1];
    
    if (engineMove && engineMove !== '(none)') {
      // Parse long algebraic notation
      const from = engineMove.substring(0, 2); // e.g., "g8"
      const to   = engineMove.substring(2, 4); // e.g., "f6"
      const promo = engineMove.length > 4 ? engineMove[4] : null;
      
      applyEngineMove(from, to, promo);
      setThinking(false);
    } else {
      // (none) = no legal moves = game over
      setGameOver(true);
    }
  }
}, [])
```

### 3. Apply the engine's move to your board

```tsx
function applyEngineMove(from: string, to: string, promotion: string | null) {
  const fromCol = 'abcdefgh'.indexOf(from[0]);
  const fromRow = 8 - parseInt(from[1], 10);
  const toCol   = 'abcdefgh'.indexOf(to[0]);
  const toRow   = 8 - parseInt(to[1], 10);
  
  // Update your board state...
  const newBoard = [...board];
  let piece = newBoard[fromRow][fromCol];
  
  // Handle promotion
  if (promotion) {
    piece = promotion; // 'q', 'r', 'b', 'n'
  }
  
  newBoard[toRow][toCol] = piece;
  newBoard[fromRow][fromCol] = null;
  
  setBoard(newBoard);
}
```

## Starting a New Game

Reset the engine's internal state when starting a new game:

```tsx
function startNewGame() {
  sendCommandToStockfish('ucinewgame');
  
  // Reset your board to starting position
  setBoard(initialBoard);
  setGameOver(false);
}
```

## Adjusting Difficulty

Control the engine's playing strength:

```tsx
// Method 1: Limit search time (simpler = weaker)
sendCommandToStockfish('go movetime 500');  // Very fast = weaker
sendCommandToStockfish('go movetime 5000'); // Slow = stronger

// Method 2: Limit search depth
sendCommandToStockfish('go depth 5');   // Beginner-ish
sendCommandToStockfish('go depth 20');  // Very strong

// Method 3: UCI Elo rating (most accurate)
sendCommandToStockfish('setoption name UCI_LimitStrength value true');
sendCommandToStockfish('setoption name UCI_Elo value 1500'); // 1320-3190
sendCommandToStockfish(`position fen ${fen}`);
sendCommandToStockfish('go movetime 2000');
```

## Handling Special Moves

Don't forget to handle these when applying engine moves:

| Move Type | How to Detect | What to Do |
|---|---|---|
| **Castling** | King moves 2 squares (`e1g1`, `e1c1`, `e8g8`, `e8c8`) | Also move the rook |
| **En passant** | Pawn captures diagonally to empty square | Remove the captured pawn from its original rank |
| **Promotion** | 5th character in move string (`e7e8q`) | Replace pawn with promoted piece |
