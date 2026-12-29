# Scientific Football Manager 5v5 — Mobile Applications

This directory contains the structure prepared for porting the application to Android and iOS.

## Architecture

```
mobile_app/
├── shared/          # Shared Rust code (models, game logic)
│   ├── src/
│   │   ├── lib.rs   # Shared library
│   │   └── ...      # Same models as desktop_app/src/models/
├── android/         # Native Android application
│   ├── Cargo.toml   # Android crate
│   └── app/
│       └── src/main/
│           ├── java/com/scientificfootball/
│           │   └── MainActivity.java
│           ├── res/
│           └── assets/
└── ios/             # Native iOS application
    └── ScientificFootball/
        └── ContentView.swift
```

<a id="stratégie-de-portage"></a>

## Porting strategy

<a id="option-1--bevy-mobile-recommandée"></a>

### Option 1: Bevy Mobile (recommended)
Bevy natively supports Android and iOS. You just need to add the targets:
```bash
# Android
rustup target add aarch64-linux-android
cargo install cargo-apk

# iOS
rustup target add aarch64-apple-ios
```

<a id="option-2--flutter--rust-ffi"></a>

### Option 2: Flutter + Rust FFI
Use Flutter for the mobile UI and Rust (via FFI) for the game logic.

<a id="modifications-nécessaires-pour-mobile"></a>

### Changes required for mobile
1. Adapt the size of UI elements (touchscreens)
2. Add gesture handling (swipe, pinch, tap)
3. Optimize performance for mobile
4. Adapt resolutions (different densities)

<a id="configuration-android-cargotoml"></a>

## Android configuration (Cargo.toml)

```toml
[package]
name = "scientific_football_manager_android"
version = "0.1.0"
edition = "2021"

[lib]
crate-type = ["cdylib"]

[dependencies]
bevy = { version = "0.15", features = ["android-game-activity"] }
# Disable dynamic_linking for Android/iOS
```

<a id="configuration-ios"></a>

## iOS configuration

```toml
[package]
name = "scientific_football_manager_ios"
version = "0.1.0"
edition = "2021"

[lib]
crate-type = ["staticlib"]

[dependencies]
bevy = { version = "0.15" }
```
