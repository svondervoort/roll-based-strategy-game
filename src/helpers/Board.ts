import { MovementMode } from "../types/CardType";
import type { Position } from "../types/BoardType";

export const boardSize = 10;
export const rockCount = 12;

// Close enough to each other to make the first rounds matter, only one player moves per round
export const startPositions: Position[] = [
  { x: 2, y: 2 },
  { x: 7, y: 2 },
  { x: 2, y: 7 },
  { x: 7, y: 7 },
];

// Only orthogonal steps, so walking distance and range are counted in the same way
const directions = [
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
];

export type Movement = {
  steps: number;
  mode: MovementMode;
};

export type SearchNode = {
  position: Position;
  steps: number; // Number of steps from the start
  from: string | null; // Key of the previous cell, null for the start
};

// Cell key -> how that cell was reached
export type SearchResult = Map<string, SearchNode>;

export function toKey({ x, y }: Position): string {
  return `${x},${y}`;
}

export function isInBounds({ x, y }: Position): boolean {
  return x >= 0 && y >= 0 && x < boardSize && y < boardSize;
}

// Range ignores rocks, you can shoot over them
export function getDistance(a: Position, b: Position): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function getAllCells(): Position[] {
  return Array.from({ length: boardSize * boardSize }, (_, i) => ({
    x: i % boardSize,
    y: Math.floor(i / boardSize),
  }));
}

// Breadth-first search that stops expanding after maxSteps.
// Every step costs the same, so the first time a cell is reached is always the shortest route.
export function search(
  start: Position,
  maxSteps: number,
  isBlocked: (key: string) => boolean,
): SearchResult {
  const visited: SearchResult = new Map([
    [toKey(start), { position: start, steps: 0, from: null }],
  ]);

  // A Map keeps its insertion order and also visits entries added while looping, so it doubles as the queue
  for (const [key, node] of visited) {
    if (node.steps >= maxSteps) continue;

    for (const direction of directions) {
      const position = { x: node.position.x + direction.x, y: node.position.y + direction.y };
      const nextKey = toKey(position);
      if (!isInBounds(position) || visited.has(nextKey) || isBlocked(nextKey)) continue;
      visited.set(nextKey, { position, steps: node.steps + 1, from: key });
    }
  }

  return visited;
}

export type Destinations = {
  cells: Position[]; // Every cell where the movement can end, nearest first
  search: SearchResult; // Includes cells that are only passed over, used to build the route
};

// The start is always included, staying put is allowed
export function getDestinations(
  start: Position,
  movement: Movement,
  blocked: Set<string>, // Rocks and other players
): Destinations {
  // Jump and Teleport pass over everything, but can only land on a free cell
  const isWalking = movement.mode === MovementMode.Walk;
  const result = search(start, movement.steps, (key) => isWalking && blocked.has(key));
  const cells = [...result.values()]
    .map((node) => node.position)
    .filter((position) => !blocked.has(toKey(position)));

  return { cells, search: result };
}

// The cells from the start (excluded) to the goal (included)
export function buildRoute(result: SearchResult, goal: Position, mode: MovementMode): Position[] {
  const goalNode = result.get(toKey(goal));
  if (!goalNode || goalNode.from === null) return [];
  if (mode === MovementMode.Teleport) return [goal];

  const route: Position[] = [];
  let node: SearchNode | undefined = goalNode;
  while (node && node.from !== null) {
    route.push(node.position);
    node = result.get(node.from);
  }
  return route.reverse();
}

// Random rocks which never cover a start position or close off a part of the board
export function createRocks(): Position[] {
  const starts = new Set(startPositions.map(toKey));
  const candidates = getAllCells().filter((cell) => !starts.has(toKey(cell)));

  while (true) {
    const pool = [...candidates];
    const rocks = Array.from(
      { length: rockCount },
      () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0],
    );
    const rockKeys = new Set(rocks.map(toKey));
    const open = search(startPositions[0], Number.POSITIVE_INFINITY, (key) => rockKeys.has(key));
    if (open.size === boardSize * boardSize - rockCount) return rocks;
  }
}
