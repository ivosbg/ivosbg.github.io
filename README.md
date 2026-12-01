# Mario Theft Auto

A browser-based 3D open-world driving/walking game (three.js) with a GTA-style loading screen.
Runs on **PC** (keyboard + mouse) and **phones / tablets** (on-screen touch controls) — the site detects which one it is opened on.

> Needs an internet connection the first time it loads: three.js r128, its GLTFLoader and a few helper
> scripts/textures are fetched from public CDNs (cdnjs, jsDelivr, GitHub raw).

## Run it

| How | Steps |
|---|---|
| **Double-click** | Open `index.html` in Chrome / Edge / Firefox / Safari. Works straight from disk. |
| **Local server** (optional) | In this folder run `python3 -m http.server 8000`, then open <http://localhost:8000> |
| **Host it** | Upload the whole folder to any static host (GitHub Pages, Netlify, Cloudflare Pages, any web server). |
| **One single file** | `python3 tools/build_single.py` → `mario-theft-auto-single.html` (everything inlined) |

## Controls

**PC:** `W A S D` move · mouse look (drag / pointer lock) · `Space` jump (handbrake in a car) · `Shift` run · `C` crouch · `Left click` fire · `Right click` aim · `Q` aim toggle · `X` reload ·
`F` enter/exit vehicle · `M` map size · `G` GPS route (cycles Church → Pier → Ciabrus → off) · `N` time of day · while driving: `H` horn · `R` radio · `Y` repair · `T` reset trip

**Phone / tablet:** left thumb = joystick (push past the outer ring to run) · right thumb = look · pinch = zoom ·
buttons: JUMP, ENTER (vehicle), CROUCH, RUN (toggle), HORN, FIRE (hold), AIM (hold), RELOAD, plus GPS pin / map / radio / day-night / repair / fullscreen / settings.

The ⚙ button opens settings: look sensitivity, control scheme (auto / touch / keyboard), graphics quality,
fullscreen and a **performance overlay** (FPS, JS time per frame, draw calls, triangles and a bottleneck verdict).

URL options: `?controls=touch` or `?controls=keyboard` (force a scheme) · `?perf=1` (show the performance overlay)

## HUD (GTA 6 style)

- **Minimap** — wide rounded panel, light lavender-grey by day and deep navy at night (follows the game's time of day).
  The white-ringed **N** orbits the panel edge; the player is the white arrow. `M` enlarges it (landmark labels appear).
- **GPS** — press `G` (touch: the 📍 button) to route to the Church, then the Pier, then Ciabrus, then off. A pink route follows the real
  roads (a graph built from the road data; gaps up to ~28 m are bridged), with the distance in the top-left of the map. If no road path
  exists it falls back to a dashed straight line. You arrive within 18 m of the target and the route clears.
- **Health bar** — slim pill under the map (above it on phones). **Wanted stars** — top-right, 6 stars + investigation badges
  (witnesses, CCTV in the village, vehicle/person, outfit at 3+ stars). Wanted level rises only when the player actually strikes a pedestrian with a moving vehicle or drives into a police cruiser; a police-initiated rear impact does not count as the player's crime. Each pedestrian registers one wanted event while down. Ordinary wall, pole and civilian-car crashes do not create wanted level. Pedestrian impacts never apply damage to the player's health bar. Player vehicle-crash damage is now triggered only by a confirmed SAT/OBB contact with a static obstacle or another vehicle and a meaningful normal closing speed; ordinary acceleration, braking, steering, cornering, drifting and blocked movement do not count as crashes. Lateral velocity is preserved in the collision solver and is no longer misread as impact force. Police-initiated player damage is gated by a confirmed SAT/OBB collision result whose other vehicle is the player's current car; police impacts against buildings, poles, traffic cars or other cruisers cannot reduce player health. Police cruisers use the shared SAT OBB collision solver, so they collide with one another, traffic and fixed blockers instead of ghosting through vehicles. Collision impulses retain each vehicle's forward and lateral velocity, allowing impacts to push cars sideways and change their heading. Police steering combines smoothed pursuit with speed-aware look-ahead corridor probes against the world's OBB blockers (building footprints, fences, structures and lampposts), then physically resolves any remaining contact. One star dispatches 2 police cruisers; the active fleet scales gradually to 3, 4, 4 and a maximum of 5 at higher wanted levels, with reinforcements arriving in waves. Uniformed officers deploy on foot only when the player is not driving, with a maximum of 4. Cruisers use the default VAZ-2104 model with flashing red/blue lightbars and visible soft red/blue glow halos. During pursuit, one lead cruiser tracks the player’s rear quarter, the second keeps a staggered trailing position, and backup units maintain spacing without trying to pass. If the player remains stopped, cruisers brake into a roadside formation and officers get out to approach; when the player drives away, officers return to their assigned cars before the pursuit resumes. The lead cruiser uses smoothed, speed-aware pursuit steering and stays behind the player instead of trying to pass. When the player brakes hard at speed, a following cruiser briefly coasts straight before smoothly reacquiring. Rear-quarter hits require near-physical vehicle contact and matching direction; the existing OBB collision solver transfers momentum and deforms both vehicles, while a brief yaw spin models a recoverable PIT-style loss of control. When police lose sight, cruisers sweep expanding arcs across the SEARCH AREA radar rather than orbiting only near its center. The supplied siren loops at a reduced, distance-scaled volume during nearby pursuit, and the supplied megaphone plays when police are dispatched or the wanted level escalates. If police lose sight, a dashed red SEARCH AREA appears on the minimap. Stay outside it to avoid reacquisition; entering it restarts the chase. Wanted heat cools only after the search lasts long enough. Code: `addWanted`, `policeUp` and `wantUp` in `js/apps/game.js`.

## Device detection

`js/core/device.js` runs first and exposes `window.DEVICE`:
`type` (`phone` / `tablet` / `desktop`), `os`, `browser`, `touch`, `controls` (`touch` / `keyboard`), `touchUI`, `label`.
It also tags `<html>` with `data-device`, `data-os`, `data-controls`, `data-orient`. iPadOS (which pretends to be a Mac),
Android tablets and touch-screen laptops are handled; a PC that gets touched is offered "Enable touch controls".
Phones get lighter default graphics and a few HUD tweaks (see `js/apps/game.js`, search for `DEVICE`).

## Folder structure

```
index.html                 page skeleton: markup + <script>/<link> tags. Script ORDER matters (see below).
css/
  solo-mode.css            game-only mode (hides the fake desktop)
  desktop-shell.css        the simulated desktop / window styles
  loader.css               GTA-style loading screen
js/
  core/device.js           device detection (window.DEVICE)
  loader/                  loading screen: lite mode, 3D tilt/parallax, fail watchdog, loader logic
  shell/                   the simulated OS: helpers, branding, icons, audio, desktop/windows, boot (solo mode + game start)
  apps/                    registry.js + one file per in-OS app. THE GAME IS js/apps/game.js
  touch/touch-controls.js  on-screen controls, settings panel, performance overlay
assets/
  img/loader/              loading-screen slides (3 backgrounds + 3 cut-out subjects)
  audio/                   loading-screen music (replace the MP3 to change the track; see README.txt there)
  data/                    big base64 blobs kept as .js on purpose (see below)
tools/build_single.py      rebuild one standalone HTML file
```

### Why the data is `.js` and not separate image/audio files
`assets/data/*.js` hold textures, sounds, the player model and the road/radio data as base64. They are JavaScript
(not loose files) so the game still works when you open `index.html` straight from disk — browsers block WebGL textures
and `fetch()` from separate files on `file://`. `images.js` / `audio.js` define `window.MTA_DATA`, which the game code
reads (`MTA_DATA.img0`, …); the other four fill the `<script type="text/plain">` placeholders in `index.html`. `police-audio.js` embeds the supplied siren and megaphone MP3s so they also work from `file://` and in the single-file HTML build; readable MP3 copies are in `assets/audio/`.

### Script order
These are classic scripts that share one global scope, so order matters: `assets/data/images.js` + `audio.js` →
`js/shell/*` → `js/apps/registry.js` → each app → `js/shell/boot.js` → the remaining data blobs → `js/touch/touch-controls.js`.
Keep that order if you add files.

## Where to change things

| I want to… | Look in |
|---|---|
| Tweak the game, world, cars, HUD | `js/apps/game.js` (search the `/* … */` section comments) |
| Grass density / look | `js/apps/game.js` → `const GR=` (`mkLayer({W,cs,nb,segs,…})`; `LOWQ` = low-end settings) |
| Graphics quality levels | `js/apps/game.js` → `const GV=` / `gvApply` |
| Touch layout, joystick, buttons | `js/touch/touch-controls.js` (CSS is at the top of that file) |
| Loading screen slides | `index.html` (`#cinemaScene0…2`), `css/loader.css`, `assets/img/loader/` |
| Device rules | `js/core/device.js` |

## Notes
- **HDR is disabled** (the game's post-processing HDR mode never switches on; `setHDR` in `js/apps/game.js`).
- iPhone **Low Power Mode** caps browsers at 30 fps — turn it off when testing performance.
- Fullscreen isn't available on iPhone Safari; use Share → *Add to Home Screen* to play fullscreen.


## Pistol and police firefights

- A procedural 9mm pistol is available on foot and from the driver seat (not while piloting the boat). Desktop controls: left mouse fires, right mouse aims, `Q` toggles aim, and `X` reloads. Mobile has held FIRE / AIM and a RELOAD button.
- The pistol has a 12-round magazine and 96 reserve rounds. Reloading takes about 1.28 seconds. A center-screen hitscan ray checks active police meshes, with static OBB occlusion, recoil, muzzle flashes, tracers, a hit marker and an ammo HUD.
- Police return fire from cruiser windows during active pursuits from 2+ stars; foot officers can return fire from 3+ stars. Police shots use distance-based spread, line-of-sight checks and hit cooldowns so they are not perfectly accurate or instant-kill.
- Shooting police raises wanted level. Police officers can be incapacitated after repeated hits; cruisers can be disabled by sustained fire and remain as wrecked obstacles.
