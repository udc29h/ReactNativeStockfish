import {
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Dimensions,
  StatusBar,
  TextInput,
} from 'react-native';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useStockfish } from '@udaychauhan/react-native-stockfish';

// ─── Chess Piece Unicode Symbols ─────────────────────────────────────────────
const PIECE_SYMBOLS: Record<string, string> = {
  K: '♔',
  Q: '♕',
  R: '♖',
  B: '♗',
  N: '♘',
  P: '♙',
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

// ─── Constants ───────────────────────────────────────────────────────────────
const INITIAL_FEN =
  'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 6 5';
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

type Square = string | null;
type Board = Square[][];

// ─── Chess Utility Functions ─────────────────────────────────────────────────
function fenToBoard(fen: string): Board {
  const rows = fen.split(' ')[0]!.split('/');
  return rows.map((row) => {
    const squares: Square[] = [];
    for (const ch of row) {
      if (/\d/.test(ch)) {
        for (let i = 0; i < parseInt(ch, 10); i++) squares.push(null);
      } else {
        squares.push(ch);
      }
    }
    return squares;
  });
}

function boardToFen(
  board: Board,
  activeColor: string,
  castling: string,
  enPassant: string,
  halfMove: number,
  fullMove: number
): string {
  const rows = board.map((row) => {
    let fenRow = '';
    let empty = 0;
    for (const sq of row) {
      if (sq === null) {
        empty++;
      } else {
        if (empty > 0) {
          fenRow += empty;
          empty = 0;
        }
        fenRow += sq;
      }
    }
    if (empty > 0) fenRow += empty;
    return fenRow;
  });
  return `${rows.join('/')} ${activeColor} ${castling} ${enPassant} ${halfMove} ${fullMove}`;
}

function algebraicToSquare(alg: string): [number, number] {
  const col = FILES.indexOf(alg[0]!);
  const rank = RANKS.indexOf(alg[1]!);
  return [rank, col];
}

function isWhitePiece(piece: string | null): boolean {
  return piece !== null && piece === piece.toUpperCase();
}

function isBlackPiece(piece: string | null): boolean {
  return piece !== null && piece === piece.toLowerCase();
}

// ─── Screen Dimensions ───────────────────────────────────────────────────────
const SCREEN_WIDTH = Dimensions.get('window').width;
const BOARD_SIZE = Math.min(SCREEN_WIDTH - 32, 400);
const SQUARE_SIZE = BOARD_SIZE / 8;

// ─── Colors ──────────────────────────────────────────────────────────────────
const COLORS = {
  bg: '#0f0f1a',
  surface: '#1a1a2e',
  surfaceLight: '#252540',
  lightSquare: '#e8dcc8',
  darkSquare: '#7b6b5d',
  selectedSquare: '#f0d060',
  lastMoveHighlight: 'rgba(255, 255, 100, 0.4)',
  accent: '#6c63ff',
  accentGlow: '#8b83ff',
  danger: '#ff6b6b',
  success: '#51cf66',
  text: '#eaeaea',
  textDim: '#8888aa',
  white: '#ffffff',
  black: '#1a1a2e',
};

// ─── Game State stored in Refs for reliable access in callbacks ──────────────
interface GameState {
  board: Board;
  activeColor: 'w' | 'b';
  castling: string;
  enPassant: string;
  halfMove: number;
  fullMove: number;
}

export default function App() {
  // ── Visual state (triggers re-renders) ─────────────────────────────────────
  const [board, setBoard] = useState<Board>(fenToBoard(INITIAL_FEN));
  const [selectedSquare, setSelectedSquare] = useState<[number, number] | null>(
    null
  );
  const [lastMove, setLastMove] = useState<{
    from: [number, number];
    to: [number, number];
  } | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [thinking, setThinking] = useState(false);
  const [evaluation, setEvaluation] = useState<string | null>(null);
  const [gameStatus, setGameStatus] = useState<string>('Your turn (White)');
  const [lastBestMove, setLastBestMove] = useState<string | null>(null);
  const [pendingEngineMove, setPendingEngineMove] = useState<string | null>(
    null
  );
  const [fenInput, setFenInput] = useState<string>(INITIAL_FEN);
  const [depthInput, setDepthInput] = useState<string>('32');

  // ── Game state ref (always current, no stale closures) ─────────────────────
  const initialFenParts = INITIAL_FEN.split(' ');
  const gameRef = useRef<GameState>({
    board: fenToBoard(INITIAL_FEN),
    activeColor: (initialFenParts[1] === 'b' ? 'b' : 'w') as 'w' | 'b',
    castling: initialFenParts[2] || '-',
    enPassant: initialFenParts[3] || '-',
    halfMove: parseInt(initialFenParts[4] || '0', 10) || 0,
    fullMove: parseInt(initialFenParts[5] || '1', 10) || 1,
  });

  const scrollRef = useRef<ScrollView>(null);

  const addLog = useCallback((msg: string) => {
    setLogs((prev) => [...prev.slice(-80), msg]);
  }, []);

  // ── Apply a move to the game state ref + visual board ──────────────────────
  const applyMove = useCallback(
    (
      fromRow: number,
      fromCol: number,
      toRow: number,
      toCol: number,
      promotion: string | null,
      isEngineMove: boolean
    ) => {
      const gs = gameRef.current;
      const newBoard = gs.board.map((r) => [...r]);
      let piece = newBoard[fromRow]![fromCol];
      const capturedPiece = newBoard[toRow]![toCol];

      if (!piece) return;

      // Handle promotion
      if (promotion) {
        piece = isEngineMove ? promotion : promotion.toUpperCase();
      } else if (piece === 'P' && toRow === 0) {
        piece = 'Q'; // auto-queen for white
      } else if (piece === 'p' && toRow === 7) {
        piece = 'q'; // auto-queen for black
      }

      newBoard[toRow]![toCol] = piece;
      newBoard[fromRow]![fromCol] = null;

      // Handle castling rook moves
      if (piece === 'K' && fromCol === 4 && fromRow === 7) {
        if (toCol === 6) {
          newBoard[7]![7] = null;
          newBoard[7]![5] = 'R';
        }
        if (toCol === 2) {
          newBoard[7]![0] = null;
          newBoard[7]![3] = 'R';
        }
      }
      if (piece === 'k' && fromCol === 4 && fromRow === 0) {
        if (toCol === 6) {
          newBoard[0]![7] = null;
          newBoard[0]![5] = 'r';
        }
        if (toCol === 2) {
          newBoard[0]![0] = null;
          newBoard[0]![3] = 'r';
        }
      }

      // Handle en passant capture
      if (
        (piece === 'P' || piece === 'p') &&
        toCol !== fromCol &&
        capturedPiece === null
      ) {
        newBoard[fromRow]![toCol] = null;
      }

      // Update castling rights
      let c = gs.castling;
      if (piece === 'K') c = c.replace(/[KQ]/g, '');
      if (piece === 'k') c = c.replace(/[kq]/g, '');
      if (piece === 'R' && fromRow === 7 && fromCol === 7)
        c = c.replace('K', '');
      if (piece === 'R' && fromRow === 7 && fromCol === 0)
        c = c.replace('Q', '');
      if (piece === 'r' && fromRow === 0 && fromCol === 7)
        c = c.replace('k', '');
      if (piece === 'r' && fromRow === 0 && fromCol === 0)
        c = c.replace('q', '');
      if (toRow === 0 && toCol === 7) c = c.replace('k', '');
      if (toRow === 0 && toCol === 0) c = c.replace('q', '');
      if (toRow === 7 && toCol === 7) c = c.replace('K', '');
      if (toRow === 7 && toCol === 0) c = c.replace('Q', '');
      c = c || '-';

      // Update en passant
      let ep = '-';
      if (piece === 'P' && fromRow === 6 && toRow === 4) {
        ep = `${FILES[fromCol]}3`;
      } else if (piece === 'p' && fromRow === 1 && toRow === 3) {
        ep = `${FILES[fromCol]}6`;
      }

      // Update half-move clock
      const hm =
        capturedPiece || piece === 'P' || piece === 'p' ? 0 : gs.halfMove + 1;

      // Update full-move number
      const fm = gs.activeColor === 'b' ? gs.fullMove + 1 : gs.fullMove;

      // Update the game state ref
      gs.board = newBoard;
      gs.activeColor = gs.activeColor === 'w' ? 'b' : 'w';
      gs.castling = c;
      gs.enPassant = ep;
      gs.halfMove = hm;
      gs.fullMove = fm;

      // Update visual state
      setBoard(newBoard);
      setLastMove({ from: [fromRow, fromCol], to: [toRow, toCol] });
      setSelectedSquare(null);
    },
    []
  );

  // ── Stockfish hook ─────────────────────────────────────────────────────────
  const sendCmdRef = useRef<(cmd: string) => void>(() => {});
  const waitingForBestMoveRef = useRef(false);
  const outputBufferRef = useRef('');

  const { stockfishLoop, stopStockfish, sendCommandToStockfish } = useStockfish(
    {
      onOutput: useCallback((output: string) => {
        // Stockfish output can arrive as full lines OR individual tokens (word-by-word).
        // We buffer the output and process complete lines, but also handle
        // the case where "bestmove" and the move arrive as separate events.
        const raw = output;
        if (!raw) return;

        // Append to buffer
        outputBufferRef.current += raw;

        // Try to extract and process complete lines (delimited by \n)
        const processToken = (token: string) => {
          if (!token) return;

          setLogs((prev) => [...prev.slice(-80), `◀ ${token}`]);

          // If we're waiting for the move after "bestmove" token
          if (waitingForBestMoveRef.current) {
            // "ponder" is not the move — skip it and wait for the actual ponder move (we don't need it)
            if (token === 'ponder') return;
            waitingForBestMoveRef.current = false;
            if (token !== '(none)') {
              setLastBestMove(token);
              setPendingEngineMove(token);
            } else {
              setThinking(false);
              setGameStatus('Game Over!');
            }
            return;
          }

          // Parse evaluation from info strings
          if (token.includes('score cp')) {
            const match = token.match(/score cp (-?\d+)/);
            if (match) {
              const cp = parseInt(match[1]!, 10);
              const evalStr = (cp / 100).toFixed(2);
              setEvaluation(cp > 0 ? `+${evalStr}` : evalStr);
            }
          }
          if (token.includes('score mate')) {
            const match = token.match(/score mate (-?\d+)/);
            if (match) {
              setEvaluation(`M${match[1]}`);
            }
          }

          // Detect bestmove — could be a full line "bestmove e7e5 ponder d2d4"
          // or just the token "bestmove" alone
          if (token.startsWith('bestmove')) {
            const parts = token.split(/\s+/);
            if (parts[1] && parts[1] !== '') {
              // Full line: "bestmove g8f6" or "bestmove g8f6 ponder d2d4"
              const move = parts[1];
              if (move !== '(none)') {
                setLastBestMove(move);
                setPendingEngineMove(move);
              } else {
                setThinking(false);
                setGameStatus('Game Over!');
              }
            } else {
              // Just "bestmove" alone — the move will come as the next token
              waitingForBestMoveRef.current = true;
            }
          }
        };

        // Process buffer: split by newlines to get complete lines
        const buffer = outputBufferRef.current;
        const lines = buffer.split('\n');

        // If there are complete lines (i.e., more than 1 segment), process all but the last
        if (lines.length > 1) {
          for (let i = 0; i < lines.length - 1; i++) {
            const line = lines[i]!.trim();
            if (line) processToken(line);
          }
          outputBufferRef.current = lines[lines.length - 1]!;
        }

        // Also process the remaining buffer if it looks like a standalone token
        // (no newline yet, but it's a complete word from a word-by-word output)
        const remaining = outputBufferRef.current.trim();
        if (remaining && !remaining.includes(' ') && remaining.length < 100) {
          // It's a single word/token — process it immediately
          // (handles word-by-word output from stdoutRead)
          processToken(remaining);
          outputBufferRef.current = '';
        } else if (remaining && remaining.startsWith('bestmove')) {
          // It's a bestmove line that came all at once
          processToken(remaining);
          outputBufferRef.current = '';
        } else if (remaining && remaining.includes('score ')) {
          // Info line with evaluation
          processToken(remaining);
          outputBufferRef.current = '';
        }
      }, []),

      onError: useCallback((error: string) => {
        setLogs((prev) => [...prev.slice(-80), `⚠ ERR: ${error}`]);
      }, []),
    }
  );

  // Keep sendCmdRef in sync
  useEffect(() => {
    sendCmdRef.current = sendCommandToStockfish;
  }, [sendCommandToStockfish]);

  // ── Initialize Stockfish ───────────────────────────────────────────────────
  useEffect(() => {
    stockfishLoop();
    const timer = setTimeout(() => {
      sendCommandToStockfish('uci\n');
      addLog('▶ uci');
    }, 800);

    return () => {
      clearTimeout(timer);
      stopStockfish();
    };
  }, [stockfishLoop, stopStockfish, sendCommandToStockfish, addLog]);

  // Auto-scroll logs
  useEffect(() => {
    const timer = setTimeout(
      () => scrollRef.current?.scrollToEnd({ animated: true }),
      100
    );
    return () => clearTimeout(timer);
  }, [logs]);

  // ── Apply engine move when pendingEngineMove is set ─────────────────────────
  useEffect(() => {
    if (!pendingEngineMove) return;

    const gs = gameRef.current;
    if (gs.activeColor === 'b') {
      const fromAlg = pendingEngineMove.substring(0, 2);
      const toAlg = pendingEngineMove.substring(2, 4);
      const promotion =
        pendingEngineMove.length > 4 ? pendingEngineMove[4]! : null;
      const [fromRow, fromCol] = algebraicToSquare(fromAlg);
      const [toRow, toCol] = algebraicToSquare(toAlg);

      console.log(
        `Applying engine move: ${pendingEngineMove} from [${fromRow},${fromCol}] to [${toRow},${toCol}]`
      );
      applyMove(fromRow, fromCol, toRow, toCol, promotion, true);

      setThinking(false);
      setGameStatus('Your turn (White)');
    } else {
      // Analysis mode — just show the bestmove
      setThinking(false);
      setGameStatus('Analysis complete');
    }

    setPendingEngineMove(null);
  }, [pendingEngineMove, applyMove]);

  // ── Ask Stockfish to play for black ────────────────────────────────────────
  const askStockfishToMove = useCallback(() => {
    const gs = gameRef.current;
    const fen = boardToFen(
      gs.board,
      gs.activeColor,
      gs.castling,
      gs.enPassant,
      gs.halfMove,
      gs.fullMove
    );

    const posCmd = `position fen ${fen}\n`;
    const goCmd = 'go movetime 1500\n';

    sendCmdRef.current(posCmd);
    addLog(`▶ position fen ${fen}`);

    sendCmdRef.current(goCmd);
    addLog('▶ go movetime 1500');

    setThinking(true);
    setGameStatus('Stockfish thinking...');
  }, [addLog]);

  // ── Player move handler ────────────────────────────────────────────────────
  const makePlayerMove = useCallback(
    (fromRow: number, fromCol: number, toRow: number, toCol: number) => {
      applyMove(fromRow, fromCol, toRow, toCol, null, false);

      // After player's move, ask Stockfish to respond
      // Small delay to let the board render update
      setTimeout(() => {
        askStockfishToMove();
      }, 150);
    },
    [applyMove, askStockfishToMove]
  );

  // ── Square press handler ───────────────────────────────────────────────────
  const handleSquarePress = useCallback(
    (row: number, col: number) => {
      const gs = gameRef.current;
      if (gs.activeColor !== 'w' || thinking) return;

      const piece = gs.board[row]![col] ?? null;

      if (selectedSquare) {
        const [selRow, selCol] = selectedSquare;
        const selectedPiece = gs.board[selRow]![selCol];

        // Clicking same square deselects
        if (selRow === row && selCol === col) {
          setSelectedSquare(null);
          return;
        }

        // Clicking another white piece re-selects
        if (piece && isWhitePiece(piece)) {
          setSelectedSquare([row, col]);
          return;
        }

        // Attempt move
        if (selectedPiece && isWhitePiece(selectedPiece)) {
          if (piece === null || isBlackPiece(piece)) {
            makePlayerMove(selRow, selCol, row, col);
            return;
          }
        }

        setSelectedSquare(null);
      } else {
        if (piece && isWhitePiece(piece)) {
          setSelectedSquare([row, col]);
        }
      }
    },
    [selectedSquare, thinking, makePlayerMove]
  );

  // ── New game ───────────────────────────────────────────────────────────────
  const handleNewGame = useCallback(() => {
    const freshBoard = fenToBoard(INITIAL_FEN);
    const parts = INITIAL_FEN.split(' ');
    gameRef.current = {
      board: freshBoard,
      activeColor: (parts[1] === 'b' ? 'b' : 'w') as 'w' | 'b',
      castling: parts[2] || '-',
      enPassant: parts[3] || '-',
      halfMove: parseInt(parts[4] || '0', 10) || 0,
      fullMove: parseInt(parts[5] || '1', 10) || 1,
    };
    setBoard(freshBoard);
    setSelectedSquare(null);
    setLastMove(null);
    setLastBestMove(null);
    setEvaluation(null);
    setThinking(false);
    setGameStatus('Your turn (White)');
    setLogs([]);

    sendCommandToStockfish('ucinewgame\n');
    addLog('▶ ucinewgame');
  }, [sendCommandToStockfish, addLog]);

  // ── Analyze current position ───────────────────────────────────────────────
  const handleAnalyze = useCallback(() => {
    const gs = gameRef.current;
    const fen = boardToFen(
      gs.board,
      gs.activeColor,
      gs.castling,
      gs.enPassant,
      gs.halfMove,
      gs.fullMove
    );

    sendCommandToStockfish(`position fen ${fen}\n`);
    addLog(`▶ position fen ${fen}`);

    const targetDepth = parseInt(depthInput, 10) || 15;
    sendCommandToStockfish(`go depth ${targetDepth}\n`);
    addLog(`▶ go depth ${targetDepth}`);

    setThinking(true);
    setGameStatus('Analyzing...');
  }, [sendCommandToStockfish, addLog, depthInput]);

  // ── Render a single square ─────────────────────────────────────────────────
  const renderSquare = (row: number, col: number) => {
    const isLight = (row + col) % 2 === 0;
    const piece = board[row]![col];
    const isSelected =
      selectedSquare && selectedSquare[0] === row && selectedSquare[1] === col;
    const isLastMove =
      lastMove &&
      ((lastMove.from[0] === row && lastMove.from[1] === col) ||
        (lastMove.to[0] === row && lastMove.to[1] === col));

    let bgColor = isLight ? COLORS.lightSquare : COLORS.darkSquare;
    if (isSelected) bgColor = COLORS.selectedSquare;
    else if (isLastMove) bgColor = COLORS.lastMoveHighlight;

    return (
      <TouchableOpacity
        key={`${row}-${col}`}
        style={[styles.square, { backgroundColor: bgColor }]}
        onPress={() => handleSquarePress(row, col)}
        activeOpacity={0.7}
      >
        {piece && (
          <Text
            style={[
              styles.piece,
              { color: isWhitePiece(piece) ? COLORS.white : COLORS.black },
              isWhitePiece(piece) && styles.whitePieceShadow,
            ]}
          >
            {PIECE_SYMBOLS[piece]}
          </Text>
        )}
        {col === 0 && (
          <Text
            style={[
              styles.coordRank,
              { color: isLight ? COLORS.darkSquare : COLORS.lightSquare },
            ]}
          >
            {RANKS[row]}
          </Text>
        )}
        {row === 7 && (
          <Text
            style={[
              styles.coordFile,
              { color: isLight ? COLORS.darkSquare : COLORS.lightSquare },
            ]}
          >
            {FILES[col]}
          </Text>
        )}
      </TouchableOpacity>
    );
  };

  // ─── RENDER ────────────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>♟ Stockfish Tester</Text>
        <Text style={styles.subtitle}>Play as White vs Stockfish</Text>
      </View>

      {/* Status Bar */}
      <View style={[styles.statusBar, thinking && styles.statusBarThinking]}>
        <View style={styles.statusLeft}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: thinking ? COLORS.danger : COLORS.success },
            ]}
          />
          <Text style={styles.statusText}>{gameStatus}</Text>
        </View>
        {evaluation && (
          <View style={styles.evalBadge}>
            <Text style={styles.evalText}>eval: {evaluation}</Text>
          </View>
        )}
      </View>

      {/* Chess Board */}
      <View style={styles.boardWrapper}>
        <View style={styles.boardShadow}>
          <View style={styles.board}>
            {RANKS.map((_rank, row) => (
              <View key={row} style={styles.boardRow}>
                {FILES.map((_file, col) => renderSquare(row, col))}
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Last engine move */}
      {lastBestMove && (
        <View style={styles.bestMoveContainer}>
          <Text style={styles.bestMoveLabel}>Last engine move:</Text>
          <Text style={styles.bestMoveValue}>{lastBestMove}</Text>
        </View>
      )}

      {/* FEN & Depth Config */}
      <View style={styles.configContainer}>
        <TextInput
          style={styles.fenInput}
          value={fenInput}
          onChangeText={setFenInput}
          placeholder="Enter FEN Position"
          placeholderTextColor={COLORS.textDim}
        />
        <View style={styles.row}>
          <TextInput
            style={styles.depthInput}
            value={depthInput}
            onChangeText={setDepthInput}
            placeholder="Depth"
            keyboardType="numeric"
            placeholderTextColor={COLORS.textDim}
          />
          <TouchableOpacity
            style={styles.button}
            onPress={() => {
              try {
                const newBoard = fenToBoard(fenInput);
                const parts = fenInput.split(' ');
                const activeColor = parts[1] === 'b' ? 'b' : 'w';
                gameRef.current = {
                  board: newBoard,
                  activeColor: activeColor as 'w' | 'b',
                  castling: parts[2] || 'KQkq',
                  enPassant: parts[3] || '-',
                  halfMove: parseInt(parts[4] || '0', 10) || 0,
                  fullMove: parseInt(parts[5] || '1', 10) || 1,
                };
                setBoard(newBoard);
                setGameStatus(
                  `Loaded FEN (${activeColor === 'w' ? 'White' : 'Black'} to move)`
                );
                setSelectedSquare(null);
                setLastMove(null);
                setLastBestMove(null);
                setEvaluation(null);
                setThinking(false);
              } catch (e) {
                addLog('⚠ Invalid FEN');
              }
            }}
          >
            <Text style={styles.buttonText}>Load FEN</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.buttonRow}>
        <TouchableOpacity style={styles.button} onPress={handleNewGame}>
          <Text style={styles.buttonText}>🔄 New Game</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, styles.analyzeButton]}
          onPress={handleAnalyze}
        >
          <Text style={styles.buttonText}>🔍 Analyze</Text>
        </TouchableOpacity>
      </View>

      {/* Stockfish Communication Log */}
      <View style={styles.logContainer}>
        <Text style={styles.logTitle}>Stockfish Communication</Text>
        <ScrollView
          ref={scrollRef}
          style={styles.logScroll}
          contentContainerStyle={styles.logContent}
        >
          {logs.map((log, i) => (
            <Text
              key={i}
              style={[
                styles.logLine,
                log.startsWith('▶') && styles.logSent,
                log.startsWith('⚠') && styles.logError,
              ]}
            >
              {log}
            </Text>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    paddingTop: 48,
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textDim,
    marginTop: 2,
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: BOARD_SIZE,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.surfaceLight,
  },
  statusBarThinking: {
    borderColor: COLORS.accent,
  },
  statusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
  evalBadge: {
    backgroundColor: COLORS.surfaceLight,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
  },
  evalText: {
    color: COLORS.accentGlow,
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  boardWrapper: {
    alignItems: 'center',
    marginBottom: 10,
  },
  boardShadow: {
    borderRadius: 6,
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  board: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    borderRadius: 4,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.surfaceLight,
  },
  boardRow: {
    flexDirection: 'row',
  },
  square: {
    width: SQUARE_SIZE,
    height: SQUARE_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  piece: {
    fontSize: SQUARE_SIZE * 0.7,
    textAlign: 'center',
  },
  whitePieceShadow: {
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  coordRank: {
    position: 'absolute',
    top: 2,
    left: 3,
    fontSize: 9,
    fontWeight: '700',
    opacity: 0.7,
  },
  coordFile: {
    position: 'absolute',
    bottom: 1,
    right: 3,
    fontSize: 9,
    fontWeight: '700',
    opacity: 0.7,
  },
  bestMoveContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  bestMoveLabel: {
    color: COLORS.textDim,
    fontSize: 12,
  },
  bestMoveValue: {
    color: COLORS.accentGlow,
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 6,
    fontFamily: 'monospace',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  button: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.surfaceLight,
  },
  analyzeButton: {
    borderColor: COLORS.accent,
  },
  buttonText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
  configContainer: {
    width: BOARD_SIZE,
    marginBottom: 12,
    gap: 8,
  },
  fenInput: {
    backgroundColor: COLORS.surface,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.surfaceLight,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    fontFamily: 'monospace',
  },
  row: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  depthInput: {
    backgroundColor: COLORS.surface,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.surfaceLight,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  logContainer: {
    flex: 1,
    width: BOARD_SIZE,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.surfaceLight,
    overflow: 'hidden',
    marginBottom: 16,
  },
  logTitle: {
    color: COLORS.textDim,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
  },
  logScroll: {
    flex: 1,
    paddingHorizontal: 12,
  },
  logContent: {
    paddingBottom: 8,
  },
  logLine: {
    color: COLORS.textDim,
    fontSize: 10,
    fontFamily: 'monospace',
    lineHeight: 16,
  },
  logSent: {
    color: COLORS.accentGlow,
  },
  logError: {
    color: COLORS.danger,
  },
});
