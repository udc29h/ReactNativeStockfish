---
sidebar_position: 7
title: NNUE Files
---

# NNUE Neural Network Files

Stockfish 17 uses **NNUE (Efficiently Updatable Neural Network)** evaluation. This requires two neural network data files to be present at runtime.

## The Files

| File | Size | Purpose |
|---|---|---|
| `nn-1111cefa1111.nnue` | ~71 MB | **Large network** — primary evaluation for most positions |
| `nn-37f18f62d772.nnue` | ~3.4 MB | **Small network** — fast evaluation for endgames (few pieces) |

## How They're Downloaded

The NNUE files are automatically downloaded during the build process:

### Android (CMake)

In `android/CMakeLists.txt`:

```cmake
set(NNUE_NAME_BIG nn-1111cefa1111.nnue)
set(NNUE_NAME_SMALL nn-37f18f62d772.nnue)

file(DOWNLOAD 
  https://tests.stockfishchess.org/api/nn/${NNUE_NAME_BIG} 
  ../cpp/${NNUE_NAME_BIG} 
  SHOW_PROGRESS)
```

### iOS (CocoaPods script phase)

In `ReactNativeStockfish.podspec`:

```bash
curl -L -o "$STOCKFISH_SOURCES_DIR/$NNUE_NAME_BIG" \
  "$DOWNLOAD_BASE_URL/$NNUE_NAME_BIG"
```

## Where the Names Come From

The NNUE file names are defined in Stockfish's source code at `cpp/stockfish/src/evaluate.h`. When upgrading Stockfish, the new NNUE names must be updated in:

1. `android/CMakeLists.txt`
2. `ReactNativeStockfish.podspec`

## Troubleshooting

### Download Fails During Build

- **Check internet access** — the files are downloaded from `tests.stockfishchess.org`
- **Check firewall/proxy settings** — corporate networks may block the download
- **Manual download** — you can manually place the NNUE files in `cpp/` if automatic download fails

### Engine Works But Plays Badly

If NNUE files are missing or corrupted, Stockfish may fall back to classical evaluation (much weaker). Check the engine's startup output for messages about NNUE loading.
