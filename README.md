# Super Mario: 100 Doors

A retro-style, lightweight 2D web platformer game built using standard HTML5 Canvas and Vanilla JavaScript.

![Super Mario: 100 Doors](https://raw.githubusercontent.com/yingzhenggastest-lab/games/main/mario_doors/screenshot.png) *(Optional preview)*

## Game Premise

Find the **ONE correct door** out of 100 in each level to advance!
*   **Wrong Doors:** Get marked with a red **X** and become disabled. You receive `+50` points.
*   **Trap Doors:** Watch out! Trap doors will trigger a red explosion and warp you all the way back to the beginning of the level, penalizing your score by `-200` points.
*   **Winning Door:** Spawns a celebration of fireworks and advances you to the next world level!

## Features

*   **Procedural Level Generator:** Spawns 100 numbered doors spaced out across a massive 12,000px horizontal world, with floating ledges, bottomless pits, and patrolling enemies.
*   **NES Aesthetic:** Retro HUD bar displaying score, world level, remaining time, checked doors, and a green progress bar.
*   **Entity Systems:** Smooth character physics (AABB platform collision, friction, gravity), custom pixel-art rendering for Mario, Goomba-style patrol monsters, and interactive door states.
*   **Stomp Mechanic:** Defeat patrolling monsters by jumping directly on top of them!

## Controls

*   **Move Left:** `A` or `Left Arrow`
*   **Move Right:** `D` or `Right Arrow`
*   **Jump:** `Space` or `W` or `Up Arrow`
*   **Enter Door:** `W` or `Up Arrow` when overlapping an unvisited door.

## Setup & Playing

Since this is a completely client-side, zero-dependency game, you do not need any complicated build setups!

1. Clone the repository:
   ```bash
   git clone https://github.com/yingzhenggastest-lab/games.git
   ```
2. Open `index.html` directly in any modern web browser:
   *   Double-click `index.html` in your file explorer.
   *   Or run a simple local development server:
       ```bash
       python3 -m http.server 8080
       ```
       Then navigate to `http://localhost:8080` in your browser.
