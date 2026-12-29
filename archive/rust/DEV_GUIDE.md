# Scientific Football Manager 5v5 - Development Guide

<a id="prerequis"></a>

## Prerequisites

<a id="outils-necessaires"></a>

### Required tools

| Tool | Version | Installation |
|-------|---------|-------------|
| Rust | 1.75+ | `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs \| sh` |
| Cargo | (included with Rust) | - |
| Python 3 | 3.8+ | For tests only |
| Git | 2.x | - |

<a id="verification-de-linstallation"></a>

### Verify the installation

```bash
rustc --version    # Should display >= 1.75.0
cargo --version
python3 --version  # >= 3.8 (for tests)
```

---

<a id="structure-du-projet"></a>

## Project structure

```
Scientific_Football_Manager_5v5/
|-- desktop_app/              # Desktop application (Rust + Bevy 0.15)
|   |-- Cargo.toml
|   |-- src/
|   |   |-- main.rs           # Entry point
|   |   |-- game_state.rs     # Global game state, screens, resources
|   |   |-- models/
|   |   |   |-- mod.rs         # Model re-exports
|   |   |   |-- player.rs     # Players, stats, special abilities
|   |   |   |-- team.rs       # Teams, formations, chemistry
|   |   |   |-- match_engine.rs  # Match simulation engine
|   |   |   |-- power_up.rs   # Scientific power-ups
|   |   |   |-- scientific_domain.rs  # Scientific fields
|   |   |-- ui/
|   |       |-- mod.rs         # UI plugins
|   |       |-- styles.rs     # Style constants (colours, etc.)
|   |       |-- components.rs # Shared UI components
|   |       |-- menu_principal.rs
|   |       |-- gestion_equipe.rs
|   |       |-- preparation_match.rs
|   |       |-- match_en_cours.rs
|   |       |-- resultat_match.rs
|   |       |-- classement.rs
|   |       |-- fiches_joueurs.rs
|
|-- mobile_app/               # Mobile applications
|   |-- shared/               # Shared Rust code (without Bevy)
|   |   |-- Cargo.toml
|   |   |-- src/
|   |       |-- lib.rs        # Library + FFI
|   |       |-- models/       # Same models as desktop
|   |-- android/              # Android application
|   |   |-- Cargo.toml
|   |   |-- app/
|   |-- ios/                  # iOS application
|       |-- ScientificFootball/
|           |-- ContentView.swift
|
|-- tests/                    # Python tests
|   |-- run_all_tests.py      # Main runner
|   |-- test_player_stats.py
|   |-- test_team_management.py
|   |-- test_match_engine.py
|   |-- test_power_ups.py
|   |-- test_scientific_domains.py
|   |-- test_game_balance.py
|   |-- test_mobile_parity.py
```

---

<a id="lancer-lapplication-en-mode-dev"></a>

## Run the application in development mode

<a id="desktop-recommande-pour-le-developpement"></a>

### Desktop (recommended for development)

```bash
cd desktop_app

# Development mode with fast compilation (dynamic linking)
cargo run --features dev

# Release mode (optimized, for performance testing)
cargo run --release

# Build only (without running)
cargo build --features dev
```

> **Note**: The `dev` feature enables `bevy/dynamic_linking`, which significantly speeds up
> incremental recompilation (from ~30s to ~2s).
> NEVER use `--features dev` for a production build.

<a id="build-de-production"></a>

### Production build

```bash
cd desktop_app

# Optimized production build
cargo build --release

# The executable is located in:
# target/release/scientific_football_manager
```

---

<a id="lancer-les-tests"></a>

## Run the tests

<a id="tests-python-logique-metier"></a>

### Python tests (business logic)

```bash
# From the project root
python3 tests/run_all_tests.py

# Or a specific test
python3 tests/test_player_stats.py
python3 tests/test_match_engine.py
python3 tests/test_game_balance.py
```

<a id="tests-rust-integres"></a>

### Built-in Rust tests

```bash
cd desktop_app
cargo test

# Tests with visible output
cargo test -- --nocapture

# Specific test
cargo test test_creation_tous_joueurs -- --nocapture
```

<a id="tests-de-la-bibliotheque-mobile-partagee"></a>

### Shared mobile library tests

```bash
cd mobile_app/shared
cargo test
```

---

<a id="suites-de-tests-disponibles"></a>

## Available test suites

| Suite | File | Description |
|-------|---------|-------------|
| Player stats | `test_player_stats.py` | Statistics, field bonuses, stamina, ratings |
| Team management | `test_team_management.py` | Formations, chemistry, automatic selection, goalkeeper |
| Match engine | `test_match_engine.py` | Simulation, periods, scores, pause/resume |
| Power-ups | `test_power_ups.py` | Durations, rarities, modifiers, inventory |
| Fields | `test_scientific_domains.py` | Bonuses, compatibilities, colours, balancing |
| Balance | `test_game_balance.py` | Monte Carlo 1000 seasons, score variety |
| Mobile parity | `test_mobile_parity.py` | Desktop/mobile consistency, FFI, Cargo.toml |

---

<a id="architecture-technique"></a>

## Technical architecture

<a id="moteur-de-jeu--bevy-015"></a>

### Game engine: Bevy 0.15

The application uses Bevy's ECS (Entity Component System):

- **States**: `EcranJeu` (enum) manages screens via `States`
- **Systems**: Each screen has its `OnEnter`, `OnExit`, `Update` systems
- **Resources**: `EtatJeu` (Resource) contains the entire game state
- **Components**: Screen markers (`EcranMenuPrincipal`, etc.) for cleanup

<a id="flux-de-jeu"></a>

### Game flow

```
MenuPrincipal
    |-- Initialize demo --> Create 2 teams with 15 players
    |-- Play --> SelectionEquipe --> MatchEnCours --> ResultatMatch
    |-- Team management --> Select starting players, training
    |-- Leaderboard --> Points table
    |-- Player profiles --> Details by player
```

<a id="modele-de-donnees"></a>

### Data model

- **15 real players** with customized stats
- **13 scientific fields** with unique bonuses and penalties
- **4 formations** (1-2-1, 1-1-2, 2-1-1, 1-1-1-1)
- **15 power-ups** of 5 different rarities
- **Team chemistry** based on field compatibility

---

## Mobile

### Android

```bash
# Prerequisites
rustup target add aarch64-linux-android
cargo install cargo-apk

# Build
cd mobile_app/android
cargo apk build --release
```

### iOS

```bash
# Prerequisites
rustup target add aarch64-apple-ios

# Build the static library
cd mobile_app/shared
cargo build --target aarch64-apple-ios --release

# Integrate the .a file into the Xcode project
```

---

<a id="corrections-de-production-appliquees"></a>

## Production fixes applied

<a id="bugs-critiques-corriges"></a>

### Critical bugs fixed

1. **`dynamic_linking` in production**: Moved to an optional `dev` feature
2. **Goalkeeper never assigned**: Automatic selection now chooses the best defensive
   player as goalkeeper (score = defense * 0.6 + jeu_de_tete * 0.4)
3. **`position_actuelle` not updated**: Every starting player now has their
   `position_actuelle` set correctly when automatic selection takes place
4. **Bevy query conflicts**: The 4 mutable queries on `BackgroundColor` in
   `gerer_controles_match` were merged into a single query with `Option<>`
5. **Squad size limit**: Corrected from 10 to 15 players (consistent with `team.rs`)
6. **Bevy comment**: Corrected "0.13" to "0.15" in `main.rs`
7. **Unnecessary import**: `use crate::ui::gestion_equipe::*` removed from `preparation_match.rs`

---

<a id="conventions-de-code"></a>

## Code conventions

- French names for business logic (joueur, equipe, match, etc.)
- English names for technical aspects (Plugin, Component, Resource)
- Documentation for public functions
- Unit tests within modules (`#[cfg(test)]`)
