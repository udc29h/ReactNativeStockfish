package com.uday.reactnativestockfish

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.fbreact.specs.NativeReactNativeStockfishSpec

import kotlinx.coroutines.*

@ReactModule(name = ReactNativeStockfishModule.NAME)
class ReactNativeStockfishModule(reactContext: ReactApplicationContext) :
  NativeReactNativeStockfishSpec(reactContext) {

  private val mainCoroutineScope = CoroutineScope(Dispatchers.Default + SupervisorJob())
  
  private var stockfishLoopJob: Job? = null
  private var outputReaderJob: Job? = null
  private var errorReaderJob: Job? = null

  external fun main()
  external fun stdoutRead(): String?
  external fun stderrRead(): String?
  external fun stdinWrite(command: String)

  override fun getName(): String {
    return NAME
  }

  init {
    System.loadLibrary("react-native-stockfish")
  }

  override fun stockfishLoop() {
    val delayTimeMs = 15L
    
    // Stop any existing instance before starting a new one
    stopStockfish()

    stockfishLoopJob = mainCoroutineScope.launch { 
      delay(delayTimeMs)
      try {
        main()
      } finally {
        // Ensure we signal that it's stopped if it finished naturally
        cancelJobs()
      }
    }

    outputReaderJob = mainCoroutineScope.launch {
      while (isActive) {
        val reactIsNotReady = reactApplicationContext.currentActivity == null
        if (reactIsNotReady) {
          delay(delayTimeMs)
          continue
        }
        val output = stdoutRead()
        if (output == null) {
          delay(delayTimeMs)
          continue
        }
        reactApplicationContext
          .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit("stockfish-output", output)
      }
    }

    errorReaderJob = mainCoroutineScope.launch {
      while (isActive) {
        val reactIsNotReady = reactApplicationContext.currentActivity == null
        if (reactIsNotReady) {
          delay(delayTimeMs)
          continue
        }
        val output = stderrRead()
        if (output == null) {
          delay(delayTimeMs)
          continue
        }
        reactApplicationContext
          .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit("stockfish-error", output)
      }
    }
  }

  override fun sendCommandToStockfish(command: String) {
    stdinWrite(command)
  }

  override fun stopStockfish() {
    sendCommandToStockfish("quit\n")
    cancelJobs()
  }

  private fun cancelJobs() {
    stockfishLoopJob?.cancel()
    outputReaderJob?.cancel()
    errorReaderJob?.cancel()
    
    stockfishLoopJob = null
    outputReaderJob = null
    errorReaderJob = null
  }

  override fun invalidate() {
    super.invalidate()
    stopStockfish()
    mainCoroutineScope.cancel()
  }

  companion object {
    const val NAME = "ReactNativeStockfish"
  }
}
