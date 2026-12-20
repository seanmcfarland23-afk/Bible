# Rimehold: Last Vigil

An original first-person wave-survival game for Unreal Engine 5, written entirely in C++.
You are the last keeper of a vault sunk in a glacier crevasse. Things crawl out of the ice in
ever-larger waves; you earn points for every hit and kill, spend them on weapons and on breaking
the ice seals to new wings, and every fifth wave something much bigger wakes up.

Everything - the arena, sky, monsters, weapon models, animation, sound effects and HUD - is made
in code, so the project has **no content assets** and needs no map of its own. It is built so real
models and sounds can be dropped in later (see "Swapping in real art and audio").

## Running it

1. Install Unreal Engine 5 and a C++ toolchain (Visual Studio with "Game development with C++").
2. Double-click `Rimehold.uproject` and accept the prompt to build the module. If the engine
   version does not match, right-click the file > *Switch Unreal Engine version*.
3. The editor opens on the engine's empty `Entry` map. Press **Play**.

If the editor says the module could not be compiled, build from a Command Prompt to see the real
errors (adjust both paths):

    "C:\...\UE_5.x\Engine\Build\BatchFiles\Build.bat" RimeholdEditor Win64 Development -project="C:\...\Rimehold\Rimehold.uproject" -waitmutex

## Controls

| Key | Action |
| --- | --- |
| WASD / mouse | Move / look |
| Shift | Sprint |
| Space | Jump |
| Left mouse | Attack (hold to stab, draw the bow, or keep casting) |
| Right mouse | Guard with the shield |
| Q, mouse wheel, 1 / 2 / 3 | Swap weapon (dagger plus two more) |
| E | Buy / interact |
| Enter | Restart after death |

## Weapons

| Weapon | Where | Cost | How it works |
| --- | --- | --- | --- |
| Vigil Dagger | start | - | Fast stabs at one target. Always in slot 1. |
| Thornbow | Nave wall | 1000 | Hold to draw, release to loose. Longer draw = faster, harder-hitting arrow. Arrows arc and stick in walls. |
| Wardblade & Aegis | Ossuary | 1500 | Wide sword swings hit everything in the arc. Hold right mouse to guard. |
| Ironjaw Crossbow | Furnace | 2000 | One heavy bolt that pierces several foes, then cranks itself back. |
| Emberwake Staff | Bellcourt | 2500 | Fireballs that explode. Uses mana, which refills on its own. |

**Guarding and parrying.** Foes rear back before they strike. Holding guard blunts a blow to 30%
and stops bolts outright. Raising the shield in the last quarter-second before the blow lands is a
**parry**: no damage, the attacker is staggered and hurt, and you get bonus points.

Other things to spend on: more arrows/bolts at the weapon's wall spot (half price), the quiver
cache in the Nave (500, refills both), the ice seals (750 / 1000 / 1500), and the **Rime Forge** in
the Bellcourt (5000) which tempers the held weapon for 2.2x damage.

## Foes

| Foe | From wave | Notes |
| --- | --- | --- |
| Rimecrawler | 1 | Hunched shambler; horned, spined and club-armed variants |
| Cinder Imp | 2 | Small, quick, fragile, ember-tailed |
| Glass Hound | 4 | Four-legged and faster than you walk |
| Hexlamp | 6 | Floating lantern that keeps its distance and lobs slow bolts |
| Vault Brute | 8 | Slow, very tough, long wind-up - the easiest thing to parry |

Bosses arrive on waves 5, 10, 15, ... in rotation and get tougher each time round:

- **The Thaw-Warden** - winds up a floor shockwave (a glowing ring shows the radius). Get out, or jump it.
- **Mother Cinder** - fires fans of embers and hatches Cinder Imps.
- **Gravemarshal Oon** - charges in a locked straight line. Sidestep, or parry the hit.

Each creature is a small jointed rig with a walk cycle, attack wind-up, stagger, a rise out of the
ice and a death topple; individuals vary in size, tint and features.

## The world

Four colour-coded rooms (ice-blue Nave, lavender Ossuary, brick-red Furnace, mossy Bellcourt) with
flickering braziers, swaying banners, turning crystals, drifting wisps, a live kiln, a great bell,
glowing mushrooms, falling snow and birds overhead. The vault is open to the sky, which runs a
five-minute day/night cycle: sun and moon, sunset colours, a wheeling star field, a ringed planet
and drifting clouds.

## Swapping in real art and audio

- **Sounds**: make a Blueprint child of `RimeGameMode`, fill `Sound Overrides` in the order of the
  `ERimeSfx` enum in `RimeTypes.h`, and set it as the game mode. Filled entries replace the
  synthesised sound.
- **Creatures**: `ARimeEnemy::BuildBody()` is the only place that builds a body. Replace it with a
  skeletal mesh and drive its animation from the same state (`State`, `AttackPose`, velocity).
- **Weapons**: `ARimePlayer::BuildViewModels()` and the `Animate...` functions in
  `RimePlayerView.cpp` are purely cosmetic; gameplay timing lives in `RimePlayer.cpp`.

## Code map (`Source/Rimehold`)

| File | What it does |
| --- | --- |
| `RimeTypes.h` | Stat tables for foes and weapons - the place to tune balance |
| `RimeGameMode` | Arena walls, navigation, wave and boss spawning |
| `RimeWorld.cpp` | Room dressing, animated props, particles, sky and day/night, sound playback |
| `RimePlayer` | Movement, input, melee, guarding, bow / crossbow / staff logic |
| `RimePlayerView.cpp` | First-person weapon models and their animation |
| `RimeEnemy` | Creature rigs, animation, AI and boss abilities |
| `RimeShot`, `RimeProjectile` | Player arrows / bolts / fireballs, and enemy bolts |
| `RimeFX` | Simple particles |
| `RimeAudio.cpp` | Sound-effect synthesiser |
| `RimeToon.cpp` | Generated glow material and ink-outline screen effect |
| `RimeInteractable`, `RimeHUD` | Shops and seals; the HUD |

## Known rough edges

- The glow material and ink outlines are generated at startup and only exist when playing from the
  editor. If the picture looks wrong, set `RIME_TOON_OUTLINES` to `0` at the top of `RimeToon.cpp`.
- Foes steer with door waypoints plus wall-sliding rather than a navmesh; they can snag on props.
- Sound is 2D with distance falloff rather than true 3D positioning.
- All shapes are engine primitives: it reads as chunky and stylised, not as finished art.
