# Rimehold: Last Vigil

An original first-person wave-survival game for Unreal Engine 5, written entirely in C++.
You are the last keeper of a vault sunk in a glacier crevasse. Things crawl out of the ice in
ever-larger waves; you earn points for every hit and kill, spend them on weapons and on breaking
the ice seals to new wings, and every fifth wave something much bigger wakes up.

Everything - the arena, lighting, monsters, HUD - is built in code from engine primitive shapes,
so the project has **no content assets** and needs no map of its own.

## Running it

1. Install Unreal Engine 5 (written against the 5.4+ API; the `.uproject` says 5.6 - if you have a
   different version, right-click `Rimehold.uproject` > *Switch Unreal Engine version*).
2. You need a C++ toolchain (Visual Studio 2022 with the "Game development with C++" workload on
   Windows, Xcode on macOS).
3. Double-click `Rimehold.uproject` and accept the prompt to build the module.
4. The editor opens on the engine's empty `Entry` map. Press **Play**.

If Play shows an empty black world, the game mode did not get picked up: create a new *Empty Level*,
set *World Settings > GameMode Override* to `RimeGameMode`, and press Play.

> Status: this code was written without access to an Unreal install, so it has **not been compiled
> or play-tested yet**. Expect a few small compile fixes and some balance tuning on first run.

## Controls

| Key | Action |
| --- | --- |
| WASD / mouse | Move / look |
| Shift | Sprint |
| Space | Jump |
| Left mouse | Fire |
| R | Reload |
| Q, mouse wheel, 1 / 2 | Swap weapon (two slots) |
| E | Buy / interact |
| Enter | Restart after death |

## How it plays

- **Points**: 10 per hit, a bounty per kill, a bonus per wave survived. You start with 500.
- **Health** regenerates after four seconds without taking damage. Hits to the upper body deal 1.5x.
- **Wall-buys**: Scatterhorn (Nave), Stormreel (Ossuary), Longwake (Furnace). Buying a weapon you
  already hold refills it for half price. The ammo cache in the Nave refills whatever you hold.
- **Ice seals** block the Ossuary (750), Furnace (1000) and Bellcourt (1500). Opening a wing also
  opens its breaches, so foes start coming from there too.
- **Rime Forge** (Bellcourt, 5000): tempers the held weapon - 2.5x damage, bigger magazine.

### Foes

| Foe | From wave | Notes |
| --- | --- | --- |
| Rimecrawler | 1 | Baseline shambler |
| Cinder Imp | 2 | Small, quick, fragile |
| Glass Hound | 4 | Faster than you walk |
| Hexlamp | 6 | Keeps its distance and lobs slow bolts |
| Vault Brute | 8 | Slow, very tough, hits hard |

### Bosses (wave 5, 10, 15, ... in rotation, tougher each time round)

- **The Thaw-Warden** - winds up a floor shockwave (a glowing ring shows the radius). Get out, or jump it.
- **Mother Cinder** - fires fans of embers and hatches Cinder Imps.
- **Gravemarshal Oon** - charges in a locked straight line. Sidestep.

## Code map (`Source/Rimehold`)

| File | What it does |
| --- | --- |
| `RimeTypes.h` | Stat tables for foes and weapons - the place to tune balance |
| `RimeGameMode` | Builds the arena, door-waypoint navigation, wave and boss spawning |
| `RimePlayer` | Movement, polled input, hitscan weapons, points, health |
| `RimeEnemy` | All foes and boss abilities, simple steering |
| `RimeProjectile` | Enemy bolts |
| `RimeInteractable` | Wall-buys, ice seals, Rime Forge, ammo cache |
| `RimeHUD` | Canvas-drawn HUD |

## Known rough edges

- Bullet tracers use debug lines, which do not render in Shipping builds.
- Foes steer with door waypoints plus wall-sliding rather than a navmesh; they can snag on props.
- Colours rely on the `Color` parameter of the engine's `BasicShapeMaterial`.
- No audio, and all art is placeholder primitives.
