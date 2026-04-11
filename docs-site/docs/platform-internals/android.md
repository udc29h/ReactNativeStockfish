---
sidebar_position: 2
title: Android
---

# Android Internals

## Architecture

| File | Role |
|---|---|
| `ReactNativeStockfishModule.kt` | TurboModule — starts engine, polls output, emits events |
| `ReactNativeStockfishPackage.kt` | Package registration for the TurboModule |
| `cpp-adapter.cpp` | JNI bridge between Kotlin and C++ |
| `CMakeLists.txt` | CMake config — compiles Stockfish + bridge, downloads NNUE files |
| `build.gradle` | Gradle config — compiles Kotlin, links CMake |

## Threading Model

The Android module uses Kotlin **coroutines** with three scopes:

```mermaid
graph TB
    subgraph "Coroutine Scopes"
        A["mainCoroutineScope<br/>Dispatchers.Default"]
        B["outputReaderCoroutineScope<br/>Dispatchers.Default"]
        C["errorReaderCoroutineScope<br/>Dispatchers.Default"]
    end

    A -->|"main()"| D[Stockfish Engine]
    B -->|"stdoutRead() loop"| E["Emit 'stockfish-output'"]
    C -->|"stderrRead() loop"| F["Emit 'stockfish-error'"]
```

- **Engine coroutine**: Calls the JNI `main()` function which runs `stockfish_main()`
- **Output reader**: Tight loop calling `stdoutRead()` with 15ms delay between polls
- **Error reader**: Same pattern for `stderrRead()`

## JNI Bridge

The `cpp-adapter.cpp` provides JNI functions that map Kotlin calls to C++:

```cpp
// Kotlin: main()          → JNI → stockfish_main()
// Kotlin: stdinWrite(cmd)  → JNI → stockfish_stdin_write(cmd)
// Kotlin: stdoutRead()     → JNI → stockfish_stdout_read()
// Kotlin: stderrRead()     → JNI → stockfish_stderr_read()
```

## Native Library Loading

The shared library is loaded in the module's `init` block:

```kotlin
init {
    System.loadLibrary("react-native-stockfish")
}
```

## CMake Build

The `CMakeLists.txt`:
1. Downloads NNUE files from `tests.stockfishchess.org`
2. Globs all Stockfish source files (`*.cpp`)
3. Compiles them into the `react-native-stockfish` shared library
4. Sets include paths for Stockfish headers

Supported ABIs: `armeabi-v7a`, `x86`, `x86_64`, `arm64-v8a`

## Stopping

When `stopStockfish()` is called:
1. Output and error reader coroutines are **cancelled**
2. A `quit` command is sent to the engine
3. The engine exits its main loop
