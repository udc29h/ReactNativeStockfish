---
sidebar_position: 4
title: UCI Protocol
---

# UCI Protocol Reference

Stockfish communicates using the **Universal Chess Interface (UCI)** protocol. This page covers the essential commands and responses you'll use with this library.

## Commands You Send (JS → Engine)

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

## Responses You Receive (Engine → JS via `onOutput`)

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

## Move Format

Stockfish uses **long algebraic notation** for moves:

| Move Type | Format | Example |
|---|---|---|
| Normal move | `<from><to>` | `e2e4`, `g1f3` |
| Promotion | `<from><to><piece>` | `e7e8q` (queen), `a2a1r` (rook) |
| Castling (king-side) | King moves two squares | `e1g1` (white), `e8g8` (black) |
| Castling (queen-side) | King moves two squares | `e1c1` (white), `e8c8` (black) |
| No legal move | `(none)` | Game over |

:::note
Promotion pieces are lowercase: `q` = queen, `r` = rook, `b` = bishop, `n` = knight.
:::

## Typical Command Flow

```mermaid
sequenceDiagram
    participant JS as Your App
    participant SF as Stockfish

    JS->>SF: uci
    SF-->>JS: id name Stockfish 17
    SF-->>JS: id author ...
    SF-->>JS: option name Hash type spin ...
    SF-->>JS: uciok

    JS->>SF: isready
    SF-->>JS: readyok

    JS->>SF: ucinewgame
    JS->>SF: position fen <FEN>
    JS->>SF: go movetime 2000
    SF-->>JS: info depth 1 score cp 50 ...
    SF-->>JS: info depth 2 score cp 35 ...
    SF-->>JS: info depth 20 score cp 28 ...
    SF-->>JS: bestmove e2e4 ponder e7e5
```

## Common Engine Options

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

## FEN String Format

FEN (Forsyth–Edwards Notation) describes a chess position in a single string:

```
rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1
│                                              │ │     │ │ │
│                                              │ │     │ │ └─ Full-move number
│                                              │ │     │ └─── Half-move clock
│                                              │ │     └───── En passant target
│                                              │ └─────────── Castling rights
│                                              └───────────── Active color (w/b)
└──────────────────────────────────────────────────────────── Piece placement
```

- **Uppercase** = White pieces (K, Q, R, B, N, P)
- **Lowercase** = Black pieces (k, q, r, b, n, p)
- **Numbers** = Empty squares
