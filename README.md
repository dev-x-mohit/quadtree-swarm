# Quadtree Swarm

An interactive, zero-dependency 2D bioluminescent spatial-partitioning game and visualizer comparing **Quadtree Spatial Partitioning** against **Brute-Force $O(N^2)$** collision detection in real time.

## Algorithm & Complexity

Each frame, up to 800 autonomous bioluminescent entities are inserted into a fresh `Quadtree` that recursively subdivides into 4 quadrants (`NW`, `NE`, `SW`, `SE`) whenever a node exceeds its capacity threshold (configurable `2`, `4`, `8`, or `16` points, up to a max depth of `10`).

| Operation | Quadtree | Brute-Force |
| :--- | :--- | :--- |
| **Tree Construction** | $O(N \log N)$ average | — |
| **All-Pairs Collision** | $O(N \log N)$ average | $O(N^2)$ — exact $N(N-1)/2$ checks |
| **Sonar Range Query** | $O(\log N + k)$ ($k$ = hits) | $O(N)$ |
| **Space Complexity** | $O(N)$ | $O(1)$ auxiliary |

## Features

- **Real-Time Mode Comparison**: Switch live between **Quadtree** and **Brute-Force** collision modes and watch the live **Checks/Frame**, **Savings %**, **Tree Nodes / Depth**, and **FPS** telemetry.
- **Interactive Sonar Query Ring**: Drag across the abyssal canvas (or steer via keyboard) to query nearby entities using `Quadtree.query(Circle)` and highlight them with electric-sky tethers.
- **Sonar Pulse & Web Audio Synth**: Click or press `Space` to emit a radial shockwave and synthesized underwater sonar ping (zero external audio files).
- **Subdivision Grid Overlay**: Toggle the recursive 4-way Quadtree bounding boxes (`G`) to see spatial density adapt as the swarm moves.
- **Auto-Solve & Step Inspection**: Enable **Auto-Solve** (`A`) for an autonomous Lissajous sonar sweep, or use **Step** (`S`) to pause and advance one frame at a time.

## Controls

- **Drag / `WASD` / `Arrow Keys`**: Move the Sonar Query Ring
- **Click / `Space`**: Emit Sonar Pulse
- **Mouse Wheel / `[` `]`**: Adjust Sonar Ring radius (`40px`–`220px`)
- **`G`**: Toggle Quadtree subdivision grid
- **`C`**: Switch between Quadtree and Brute-Force modes
- **`A`**: Toggle Auto-Solve sweep
- **`S`**: Step 1 frame (pauses live loop)
- **`P`**: Play / Pause
- **`R`**: Reset swarm
- **`M`**: Mute / Unmute Web Audio synth

## How to Run Locally

No build step or package manager required. Open `index.html` directly in any modern browser, or serve the folder over a local static server:

```bash
npx serve .
# or
python -m http.server 8080
```
