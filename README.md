# GambutGuard – Peatland Fire Simulator

**GambutGuard** is a browser-based simulator that shows how fires spread through tropical peatland (*gambut* in Indonesian) and which strategies actually stop them. It was made for the **GENIUS Olympiad – Coding** category, theme **Extreme Heat & Wildfires**.

▶ **Live demo:** https://YOUR-USERNAME.github.io/YOUR-REPO/
*(replace with your GitHub Pages link)*

---

## 1. The problem

Peat is soil made of partly decayed plant material that has built up in waterlogged swamps over thousands of years. Indonesia has some of the largest tropical peatlands in the world. When peat is drained, for example with canals for plantations, it dries out and becomes fuel. A peat fire burns in **two places at once**:

- **On the surface:** vegetation burns fast and is easy to see.
- **Underground:** the peat itself smoulders slowly and out of sight, sometimes for weeks. It can come back up to the surface far from where firefighters stopped the visible flames.

Smouldering peat produces thick, toxic haze and releases large amounts of stored carbon. In dry El Niño years such as 2015 and 2019, peat fires in Indonesia caused haze crises across Southeast Asia. Extreme heat and drought make this worse: drier peat catches fire more easily and burns deeper.

Most people, including many decision makers, only ever see the surface fire. That leads to a common mistake: thinking that a firebreak or a fire truck has "solved" a fire that is still burning underground. **GambutGuard lets students and planners see the hidden layer** and test strategies against it: firebreaks, fire trucks and **rewetting** (raising the water level so the peat cannot burn).

## 2. The approach

GambutGuard models the landscape as a **two-layer stochastic cellular automaton**:

- The map is a grid of **44 × 30 cells**. Each cell has a land type (peat, forest, oil palm, canal/river) and a moisture level.
- **Layer 1 – surface:** vegetation burns quickly and spreads to the **8 neighbouring cells**, pushed by the wind.
- **Layer 2 – underground:** only **peat** cells have this layer. Fire there spreads slowly to the **4 direct neighbours**, can relight the surface above it (*re-emergence*), and goes out only when the peat is wet or used up.
- **One tick = 4 hours**, so 6 ticks = 1 day. Every tick, all cells are updated at the same time from a copy of the current state (a *synchronous update*), so the result does not depend on the order in which cells are visited.
- The player sets wind, moisture and season (Normal / El Niño), uses tools on the map, and compares runs in a history that marks the best result.

Three ways to play:

- **Free play:** no limits. *New map* generates a random landscape with a visible number (for example *Map #48213*); *Reset* rebuilds the same map, so strategies can be compared fairly.
- **Challenge:** 5 levels with locked conditions, limited supplies and a target (see section 6).
- **Real-world case:** 4 illustrative maps inspired by typical peatland in Kalimantan and Sumatra. *These are illustrative scenarios, not real map data.*

### The fire model

A burning surface cell tries to ignite each of its 8 neighbours with probability

```
p = 0.2 × (1 − moisture) × landFactor × windFactor × seasonFactor ÷ diagonalFactor
```

- **landFactor:** oil palm 1.25 (drained, dry), peat 1.0, forest 0.7 (shaded, humid), canal 0.
- **windFactor** = `max(0.2, 1 + speed × 0.17 × cos θ)`, where θ is the angle between the wind and the direction of spread: fast downwind, slow upwind.
- **seasonFactor:** El Niño × 1.3. **diagonalFactor:** 1.4 for diagonal neighbours (they are farther away).

Underground:

- A burning **peat** cell ignites the peat below it with `p = 0.2 × (1 − m)² × (El Niño × 1.5)`.
- Smouldering peat spreads to its 4 neighbours, peat only: `p = 0.035 × (1 − m)² × (El Niño × 1.6)`. The squared term makes dry peat much more dangerous than slightly damp peat.
- Moisture above **0.8** puts underground fire out. That is why rewetting works.
- After 45 ticks (about 7.5 days) the peat in a cell is used up (*burnt-out*).
- **Re-emergence:** smouldering peat relights unburnt vegetation above it with `p = 0.006 × (1 − m)`. This is how fire "jumps" past firebreaks and comes back after the trucks leave.

Moisture: every cell has a target = slider moisture (× 0.6 in El Niño) + a fixed local offset (smooth pattern, forest + 0.08, plantation − 0.08, peat near drainage canals is drier). Each tick moisture moves 1.2 % of the way back to its target, so rewetted ground slowly dries out again.

| Tool | What it does in the model | Stops surface fire | Stops underground fire |
|---|---|---|---|
| Firebreak | turns an unburnt cell into bare ground | yes | **no** (fire passes beneath) |
| Rewet | sets moisture = 1 in a 3 × 3 area | yes, for a while | **yes** |
| Fire truck | for 4 days, puts out surface flames in a 5 × 5 area | yes, while it stays | **no** |

All model numbers are in one place: `js/config/constants.js` → `FIRE_MODEL`.

## 3. Algorithm choices

| Where | Algorithm | Data structure | Time complexity |
|---|---|---|---|
| Map generator: distance of every cell to the nearest water (`js/core/map-generator.js`) | **Multi-source breadth-first search** | FIFO queue in a fixed-size `Int32Array` with a head pointer, distances in an `Int16Array` | **O(W·H)** |
| One simulation tick (`js/core/simulation.js`) | Synchronous cellular-automaton update | Typed arrays (`Uint8Array`, `Float32Array`), one per cell property; next state written to a copy | O(W·H) per tick |
| Dragging a firebreak (`js/ui/map-input.js`) | **Bresenham's line algorithm**, changed to give a 4-connected line | integers only | O(max(\|dx\|, \|dy\|)) |
| Reproducible maps (`js/core/random.js`) | mulberry32 seeded pseudo-random generator + value noise | closure state; coarse grid of random values | O(1) per number / lookup |
| Best run in the history (`js/core/history.js`) | single-pass minimum | array of run records | O(n) |

### 3.1 Multi-source BFS distance field (the main non-trivial algorithm)

The random map generator needs to know, for every cell, **how far it is from the river or a canal**. Riverside forest grows in a band near the water, and remnant peat-swamp forest appears more often deep inside the peat dome, far from the water.

Running a separate search from every cell would cost O((W·H)²). Instead, **all water cells start in the queue at once** (distance 0). The search then grows outward ring by ring:

```js
// js/core/map-generator.js (simplified)
const distance = new Int16Array(CELL_COUNT).fill(-1);
const queue = new Int32Array(CELL_COUNT);       // every cell is added at most once
let head = 0, tail = 0;
for (each water cell) { distance[cell] = 0; queue[tail++] = cell; }
while (head < tail) {
  const cell = queue[head++];                   // dequeue in O(1)
  for (each of its 4 neighbours) {
    if (distance[neighbour] < 0) {              // not reached yet
      distance[neighbour] = distance[cell] + 1;
      queue[tail++] = neighbour;                // enqueue in O(1)
    }
  }
}
```

- **Why BFS:** on a grid where every step costs the same, BFS visits cells in order of distance, so the **first time a cell is reached is the shortest distance**. A heavier algorithm such as Dijkstra (with a priority queue, O(N log N)) is not needed.
- **Why a typed-array queue:** `Array.shift()` moves every remaining element, so it costs O(n) per removal and the whole search would become O(N²). A fixed `Int32Array` with a moving `head` pointer makes both enqueue and dequeue O(1), and it never needs to grow because each of the N = W·H cells enters the queue at most once.
- **Time complexity: O(W·H)**: every cell is enqueued once and checks 4 neighbours. **Space: O(W·H).**

### 3.2 Cellular automaton update

Every tick the model reads the current `surface` and `underground` arrays and writes into copies (`next`). Because no cell sees a half-updated neighbour, the update is fair in every direction. Each cell looks at a fixed number of neighbours (8 or 4), so a tick is **O(W·H)**. Fire spread uses `Math.random()`, so runs differ a little, like real fires. The **maps** use a seeded generator, so the land is identical every run.

### 3.3 Bresenham line for dragged firebreaks

Pointer events arrive only every few milliseconds, so a fast drag can skip cells. The line between two pointer positions is filled in with Bresenham's algorithm (integer arithmetic only). It was changed in one way: on a diagonal step an extra cell is added, making the line **4-connected**. Otherwise surface fire, which spreads to 8 neighbours, could slip through the diagonal gap.

### 3.4 Map generator

*New map* picks a seed (10000–99999) and builds the map from it:

1. **River** from edge to edge: base position + two sine waves + a smoothed random walk, carved 4-connected (fire cannot cross it diagonally).
2. **Distance field** to the water (the BFS above).
3. **Riverside forest** in a band whose width (1–4 cells) follows value noise.
4. **Peat dome** with remnant forest patches, more likely the farther a cell is from water.
5. **Oil palm** blocks along the edge away from the river, with straight **drainage canals** that dry the peat within 2 cells.
6. **Smoothing:** two cellular-automaton passes remove isolated single cells.
7. **Composition check:** peat 45–65 %, forest 15–30 %, oil palm 10–25 %, water < 8 %. Otherwise the generator tries again with the next seed (deterministic).

## 4. Project structure

```
index.html              semantic page structure, dialogs and <template>s (no inline styles or handlers)
css/styles.css          the whole pixel-art theme; colours, font sizes and bevels are CSS custom properties
js/
  main.js               entry point: paints the art, connects the controls, starts the game and render loop
  game.js               controller: scenarios, start/pause, tools, history, win/lose
  state.js              the interface state in one object
  config/               constants.js (grid, FIRE_MODEL, tools, speeds), scenarios.js (levels, cases)
  core/                 the model, no DOM access: simulation, map builders, map generator (BFS),
                        seeded random + value noise, history, level progress, safe localStorage
  render/               pixel art: sprites, terrain cache, animated effects, render loop, compass, logo
  ui/                   one module per part of the page (views, input, tutorial, dialogs, keyboard)
  audio/sound.js        Kenney interface sounds + Web Audio synthesis
assets/                 font, cursors, favicon, sound files and their licenses
```

**Coding conventions used:**

- **Semantic, accessible HTML:** `header`, `main`, `section`s with headings, `fieldset`/`legend` for the wind compass (eight real radio buttons, so arrow keys work natively), `label`s for every control, `output` for live values, `dl` for statistics, `ol` for the history, native `<dialog>` for the tutorial and dialogs (focus stays inside, Esc closes), `<progress>` bars, a skip link, `aria-pressed`, `aria-live` regions, `aria-keyshortcuts`, and screen-reader text for icon-only buttons. All controls work with the keyboard, and `prefers-reduced-motion` is respected.
- **CSS:** kebab-case class names only, colours and sizes as custom properties in `:root`. JavaScript never writes styles directly; it only sets a few **custom properties** for values that are only known at runtime (`--map-width`, `--tour-x` / `--tour-y`, the slider `--fill`).
- **JavaScript:** ES modules, `const`/`let` only, small single-purpose functions with descriptive names, `addEventListener` only (no `onclick`), and content added with `textContent` or cloned `<template>`s (never `innerHTML`).

## 5. How to run

The site is plain **HTML + CSS + JavaScript** (no libraries, no build step, no login, no server code).

- **GitHub Pages (recommended):** push the folder to a repository, then *Settings → Pages → Deploy from branch* (`main`, `/root`). The site opens at the repository URL.
- **On your own computer:** browsers do not load JavaScript modules from `file://`, so double-clicking `index.html` only shows a short notice (from `js/file-protocol-notice.js`, a classic script that still runs from a file). Start a small local server in the folder instead:

  ```
  python -m http.server 8000
  ```

  and open `http://localhost:8000`. (Any static server works, for example the *Live Server* extension in VS Code.)

Everything is loaded from the site itself; the app needs no internet connection after it has loaded.

## 6. Features

- **Two-layer map** with *Surface* and *Underground* views (shortcut `V`).
- **Challenge mode: 5 levels.** Each has its own fixed map, starting fires, locked conditions, supplies and target. Level *n + 1* unlocks after level *n* is won; progress is saved.

  | Level | Conditions | Supplies (firebreak / rewet / trucks) | Target |
  |---|---|---|---|
  | 1 First smoke | light wind (3), normal season, fires in a plantation | 45 / 20 / 4 | < 35 % |
  | 2 Drained edge | wind 5, a drainage canal dries the peat beside it | 40 / 20 / 1 | < 35 % |
  | 3 Hidden fire | El Niño, one fire already smouldering underground | 45 / 25 / 3 | < 30 % |
  | 4 Wind storm | strong wind (8), three separate fires | 34 / 14 / 2 | < 35 % |
  | 5 El Niño inferno | El Niño + strong wind, peat already burning | 22 / 10 / 1 | < 25 % |

  **Win rule:** the fire must be completely out (surface *and* underground) and burned land under the target. Every level was tested automatically: no intervention and random tool placement lost every time, and a planned strategy won (9–10 out of 10 runs).
- **Comparison history:** every finished or reset run becomes a card (strategy, % burned, underground cells, duration, conditions). The best run gets a gold frame and a BEST tag.
- **Education mode:** short explanations appear when fire enters the peat, re-emerges, or when a tool is used.
- **Guided tutorial** (9 steps) on the first visit, **keyboard shortcuts** (`?` shows the list), **map fullscreen** with a small HUD, **sound** with mute and volume.
- **Original pixel art drawn with code:** the map is a 220 × 150 "art pixel" picture scaled by the largest whole number that fits, so pixels stay sharp. Sprites are written as text grids. A terrain cache is repainted only when the model changes; flames, smoke, water and trucks are animated every frame with `requestAnimationFrame`.

## 7. Limitations

GambutGuard is a **simplified simulation for education and planning discussions, not an official fire-prediction tool.**

- The probabilities were chosen to show realistic *behaviour* (fast surface fire, slow hidden underground fire, wind and drought effects). They are not calibrated against measured fire data.
- One cell has one land type; in reality many plantations and forests also sit on peat.
- Peat depth, water-table depth, slope, rain, ember spotting, smoke and carbon emissions are not modelled.
- Time and distance are approximate (1 tick ≈ 4 hours; cells have no exact size).
- The real-world cases are illustrative maps, **not real map data**.

## 8. Credits

- **Font:** BoldPixels by YukiPixels (CC BY-SA 4.0), https://yukipixels.itch.io/boldpixels. See `assets/fonts/LICENSE-BoldPixels.txt`.
- **Cursors:** Cursor Pixel Pack by Kenney (CC0), https://kenney.nl/assets/cursor-pixel-pack. Four tiles were cut out and enlarged 2×. See `assets/cursors/LICENSE-cursors.txt`.
- **Sound effects:** Interface Sounds by Kenney (www.kenney.nl), CC0. See `assets/audio/License-Kenney-Interface-Sounds.txt`. Fire, ignite and siren sounds are synthesized with the Web Audio API.
- Everything else (simulation, map art, sprites, icons, logo, banner) was made for this project.

## 9. How AI was used

> **Student: check and edit this section so it matches exactly what you did.**

AI was used as a **development tool**, not inside the app: GambutGuard makes no AI or network calls while it runs. All behaviour comes from the rules described above.

This project was developed with help from an AI coding assistant (Claude by Anthropic):

- **Done by the student:** the project idea and topic, the first version of the simulator, the requirements and feature list for every version, design decisions (what to keep, change or drop), testing, and checking the final result. *(edit as needed)*
- **Done with AI help:**
  - Writing and refactoring code to the student's requirements, version by version: comparison history, scenarios, wind compass, fire trucks, tutorial, education mode, the pixel-art renderer, the 5 Challenge levels (with automated win/lose testing), the random map generator, BoldPixels font and cursors, keyboard shortcuts and the sound system.
  - **This website version:** splitting the single-file app into `index.html`, `css/styles.css` and 42 JavaScript modules; semantic, accessible HTML (native dialogs, fieldset/radio compass, templates); kebab-case CSS with custom properties; no inline styles or handlers; documenting the BFS distance field with its time complexity. The model formulas and numbers were **not** changed. An automated test with a fixed random seed showed that the new code produces exactly the same maps and fire spread as the single-file version.
  - Drafting this README.
- The AI-generated code was reviewed and tested in the browser (desktop sizes 1280–1440 px and a phone size), and the student can explain how each part works.
