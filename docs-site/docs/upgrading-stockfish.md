---
sidebar_position: 8
title: Upgrading Stockfish
---

# Upgrading Stockfish Sources

Follow these steps to upgrade to a newer version of Stockfish.

## Step 1: Copy New Sources

1. Download the new Stockfish release from [stockfishchess.org](https://stockfishchess.org/)
2. Create `cpp/stockfish/` (or replace the existing one)
3. Copy the `src/` folder from the new Stockfish release into `cpp/stockfish/`

## Step 2: Rename Entry Point

In `stockfish/src/main.cpp`, rename the `main` function:

```cpp
// Before:
int main(int argc, char* argv[]) {

// After:
int stockfish_core(int argc, char* argv[]) {
```

## Step 3: Apply Stream Redirection

This is the most involved step. You need to redirect all standard I/O to fake streams.

### 3a. Copy the fixes folder

Copy `cpp/fixes/` into `cpp/stockfish/` (so it becomes `cpp/stockfish/fixes/`).

### 3b. Replace stream objects

In all Stockfish source files:

| Find | Replace With |
|---|---|
| `cout` | `fakeout` |
| `cin` | `fakein` |
| `cerr` | `fakeerr` |
| `endl` | `fakeendl` |
| `cout.rdbuf()` | `fakeout.rdbuf()` |

:::warning
**Do NOT** replace `sync_cout` — it gets handled separately in step 3d.
:::

### 3c. Add includes

Add to all modified files:

```cpp
#include "../fixes/fixes.h"
```

Adjust the relative path based on the file's location.

### 3d. Update sync macros

In `misc.h`, replace:

```cpp
// Original:
#define sync_cout std::cout << IO_LOCK
#define sync_endl std::endl << IO_UNLOCK
```

With:

```cpp
// Modified:
#define sync_cout fakeout << IO_LOCK
#define sync_endl fakeendl << IO_UNLOCK
```

And add the include:

```cpp
#include "../../fixes/fixes.h"
```

## Step 4: Update NNUE Filenames

Open `cpp/stockfish/src/evaluate.h` and note the NNUE file names. Then update them in:

### `android/CMakeLists.txt`

```cmake
set(NNUE_NAME_BIG nn-NEW_BIG_NAME.nnue)
set(NNUE_NAME_SMALL nn-NEW_SMALL_NAME.nnue)
```

### `ReactNativeStockfish.podspec`

```ruby
NNUE_NAME_BIG="nn-NEW_BIG_NAME.nnue"
NNUE_NAME_SMALL="nn-NEW_SMALL_NAME.nnue"
```

## Step 5: Build and Test

```bash
# Clean build artifacts
yarn clean

# Rebuild everything  
yarn example android  # or yarn example ios
```

## Checklist

- [ ] New Stockfish `src/` folder copied
- [ ] `main()` renamed to `stockfish_core()`
- [ ] `fixes/` folder copied into `stockfish/`
- [ ] All `cout`→`fakeout`, `cin`→`fakein`, `cerr`→`fakeerr`, `endl`→`fakeendl`
- [ ] `sync_cout`/`sync_endl` macros updated in `misc.h`
- [ ] `#include "../fixes/fixes.h"` added to all modified files
- [ ] NNUE names updated in `CMakeLists.txt` and `.podspec`
- [ ] Clean build succeeds on both platforms
- [ ] Engine responds correctly to UCI commands
