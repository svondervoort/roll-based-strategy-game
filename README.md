# Card Based Strategy Game

## Concept
Every player can add a select set of cards to the stacks.
There are 3 stacks: **Color**, **Movement** and **Action**.
After all players ended their card-adding turn a random card gets picked from each stack.
This create a game of random change which players can influence by adding specific cards to the stack to increase changes.

### Game board
Every player has a pawn on a 10x10 board with random rocks. The picked player first moves with the picked movement card and can then use the picked action on somebody within range. If nobody is within range, the action is lost.
Steps and range are counted without diagonals. Rocks block walking, but not actions.

| Movement | Reach |
| --- | --- |
| Walk | 2 steps |
| Run | 4 steps |
| Jump | 3 steps, over rocks and players |
| Teleport | Any free cell |

| Action | Range |
| --- | --- |
| Punch | 1 |
| Special | 2 |
| Heal, Shield | Yourself, or somebody within 3 |
| Pistol | 4 |
| Rocket | 6 |

## Roadmap

### V1
- ~~Card stack logic~~
- ~~Logging of round~~
- ~~Player card stack~~
- ~~Card shuffle per player~~
- ~~Card stack per player~~
- ~~Card shuffle per player~~
- ~~Player stats~~
- ~~Enemy stats~~
- ~~Game mechanic~~
- ~~Add loss state~~
- Add win state
- Update log to include actions
- Enemy card logic
- Prevent dead enemies from taking actions
- Add health action(s)
- Add game start screen
- Add option to remove/add enemy players

### V2
- ~~Add strategy logic/game board~~
- ~~Add movement card stack~~
- Add 3D game board (Three.js)

### V3
- Add multiplayer logic

## Tech Stack
React 19 + TypeScript + Tailwind CSS v4, built with Vite.

## Installation and running
``` bash
npm install
npm run dev
```

## Helpful resources
- [Kirupa - Auto-navigating our Grid using Breadth-First Search (BFS)](https://www.kirupa.com/data_structures_algorithms/auto_navigating_grid_using_bfs.htm)