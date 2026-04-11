---
sidebar_position: 2
title: Installation
---

# Installation

## Install the package

```bash
# Using npm
npm install @udaychauhan/react-native-stockfish

# Using yarn
yarn add @udaychauhan/react-native-stockfish
```

## iOS Additional Step

After installing, run CocoaPods:

```bash
cd ios && pod install
```

:::important
The first build will download the NNUE neural network files (~78 MB total) from `tests.stockfishchess.org`. Ensure you have internet access during the initial build. On Android, these are fetched by CMake; on iOS, by a CocoaPods script phase.
:::

## Requirements

| Requirement | Minimum |
|---|---|
| React Native | 0.71+ (TurboModule / New Architecture support) |
| iOS | `min_ios_version_supported` (set by React Native) |
| Android NDK | Required (CMake builds the C++ code) |
| C++ Standard | C++17 |
| Node.js | 18+ |

## Linking

This library uses React Native's **New Architecture (TurboModules)**. It is auto-linked on both platforms — no manual linking is required.

On Android, the native C++ code is built via CMake during the Gradle build. On iOS, it is included via CocoaPods.
