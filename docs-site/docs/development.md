---
sidebar_position: 10
title: Development
---

# Development Workflow

This project uses **Yarn workspaces** as a monorepo.

## Project Structure

```
ReactNativeStockfish/
├── src/                  ← Library source (TypeScript)
├── android/              ← Android native code (Kotlin + C++)
├── ios/                  ← iOS native code (Objective-C++)
├── cpp/                  ← Shared C++ code + Stockfish sources
├── example/              ← Example React Native app
└── docs-site/            ← Docusaurus documentation site
```

## Setup

```bash
# Install dependencies
yarn

# Start Metro bundler for the example app
yarn example start
```

## Running the Example App

```bash
# Android
yarn example android

# iOS (requires macOS)
yarn example ios
```

The example app uses the local library source via Yarn workspaces, so JavaScript changes to the library reflect immediately. **Native code changes** (C++, Kotlin, ObjC) require a full rebuild.

## Quality Checks

```bash
# Type-check TypeScript
yarn typecheck

# Lint JavaScript/TypeScript
yarn lint

# Fix lint errors
yarn lint --fix

# Run tests
yarn test
```

## Building the Library

```bash
# Build for publishing (compiles TypeScript → JS)
yarn prepare
```

## Publishing

```bash
# Publish a new version (uses release-it)
yarn release
```

This handles:
- Bumping the version
- Creating a git tag
- Publishing to npm
- Creating a GitHub release

## Commit Convention

The project uses [Conventional Commits](https://www.conventionalcommits.org/):

| Prefix | Usage |
|---|---|
| `fix:` | Bug fixes |
| `feat:` | New features |
| `refactor:` | Code refactoring |
| `docs:` | Documentation changes |
| `test:` | Tests |
| `chore:` | Tooling/config changes |

## Documentation Site

```bash
# Start docs dev server
npm start     # from docs-site/

# Build docs for production
npm run build # from docs-site/
```
