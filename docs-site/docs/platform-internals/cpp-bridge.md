---
sidebar_position: 4
title: C++ Bridge
---

# C++ Bridge Layer

The bridge layer connects the native platform code to the Stockfish engine via custom stream redirection.

## File Structure

```
cpp/
├── react-native-stockfish.h          ← Public C++ API header
├── react-native-stockfish.cpp        ← Bridge function implementations
├── nn-1111cefa1111.nnue              ← Large NNUE evaluation file
├── nn-37f18f62d772.nnue              ← Small NNUE evaluation file
└── stockfish/
    ├── src/                          ← Stockfish 17 source (modified)
    │   ├── main.cpp                  ← Entry point (main → stockfish_core)
    │   ├── evaluate.h                ← NNUE file names defined here
    │   ├── misc.h                    ← sync_cout/sync_endl macros
    │   └── ...                       ← All other Stockfish sources
    └── fixes/
        ├── fixes.h                   ← Master include
        ├── stream_fix.h              ← FakeStream class declaration
        ├── stream_fix.cpp            ← FakeStream implementation
        ├── small_fixes.h             ← Platform-specific patches
        └── small_fixes.cpp           ← Platform-specific implementations
```

## Bridge Functions

### `stockfish_main()`

Starts the Stockfish engine. This is a **blocking** call — it runs the engine's main loop until `quit` is received.

```cpp
int stockfish_main() {
    int argc = 1;
    char *argv[] = {(char *)""};
    int exitCode = stockfish_core(argc, argv); // renamed from main()

    fakeout << "quit\n" << "\n"; // Signal output readers
    fakeout.close();
    fakein.close();

    return exitCode;
}
```

### `stockfish_stdin_write(data)`

Writes a command to the engine's input stream:

```cpp
ssize_t stockfish_stdin_write(const char *data) {
    std::string val(data);
    fakein << val << fakeendl; // Thread-safe write to queue
    return val.length();
}
```

### `stockfish_stdout_read()`

Reads a line from the engine's output. **Blocks** until data is available:

```cpp
char *stockfish_stdout_read() {
    if (getline(fakeout, data)) {
        // Copy to buffer (max 1024 chars)
        return buffer;
    }
    return nullptr; // Stream closed
}
```

### `stockfish_stderr_read()`

Same as stdout but reads from `fakeerr`. Used for diagnostic messages.

## FakeStream Class

The `FakeStream` class replaces C++ standard streams with a thread-safe queued implementation.

### Key Features

| Feature | Implementation |
|---|---|
| Thread-safe writes | `std::lock_guard<std::mutex>` |
| Blocking reads | `std::condition_variable::wait()` |
| Non-blocking check | `try_get_line()` returns false if empty |
| Shutdown support | `close()` unblocks all waiting readers |

### How It Works

```mermaid
graph LR
    subgraph "FakeStream"
        Q["string_queue"]
        M["mutex_guard"]
        CV["mutex_signal"]
    end

    A["Engine writes: fakeout << data"] -->|"lock + push"| Q
    Q -->|"notify_one"| CV
    CV -->|"wait + pop"| B["Native reader: stockfish_stdout_read()"]
```

### Global Instances

```cpp
FakeStream fakeout;  // Replaces std::cout
FakeStream fakein;   // Replaces std::cin
FakeStream fakeerr;  // Replaces std::cerr
std::string fakeendl("\n"); // Replaces std::endl
```

### Stockfish Source Modifications

All Stockfish source files have been modified to use fake streams:

```cpp
// Original Stockfish code:
cout << "info depth " << depth << endl;
cin >> command;

// Modified for this library:
fakeout << "info depth " << depth << fakeendl;
fakein >> command;
```

The `sync_cout` and `sync_endl` macros in `misc.h` are also redirected:

```cpp
// Original:
#define sync_cout std::cout << IO_LOCK
#define sync_endl std::endl << IO_UNLOCK

// Modified:
#define sync_cout fakeout << IO_LOCK
#define sync_endl fakeendl << IO_UNLOCK
```
