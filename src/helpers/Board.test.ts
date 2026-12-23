import { MovementMode } from "../types/CardType";
import {
  boardSize,
  buildRoute,
  createRocks,
  getDestinations,
  getDistance,
  rockCount,
  search,
  startPositions,
  toKey,
} from "./Board";

const walk = (steps: number) => ({ steps, mode: MovementMode.Walk });
const jump = (steps: number) => ({ steps, mode: MovementMode.Jump });
const teleport = { steps: Number.POSITIVE_INFINITY, mode: MovementMode.Teleport };
const keys = (cells: { x: number; y: number }[]) => new Set(cells.map(toKey));

describe("getDestinations", () => {
  it("limits walking to the number of steps, without diagonals", () => {
    const { cells } = getDestinations({ x: 5, y: 5 }, walk(2), new Set());
    expect(cells).toHaveLength(13); // The start, 4 cells at 1 step and 8 at 2 steps
    expect(cells.every((cell) => getDistance(cell, { x: 5, y: 5 }) <= 2)).toBe(true);
  });

  it("stays on the board", () => {
    const { cells } = getDestinations({ x: 0, y: 0 }, walk(1), new Set());
    expect(keys(cells)).toEqual(new Set(["0,0", "1,0", "0,1"]));
  });

  it("walks around blocked cells", () => {
    const blocked = new Set(["1,0"]);
    expect(keys(getDestinations({ x: 0, y: 0 }, walk(3), blocked).cells).has("2,0")).toBe(false);

    const { cells, search: result } = getDestinations({ x: 0, y: 0 }, walk(4), blocked);
    expect(keys(cells).has("2,0")).toBe(true);
    expect(buildRoute(result, { x: 2, y: 0 }, MovementMode.Walk).map(toKey)).toEqual([
      "0,1",
      "1,1",
      "2,1",
      "2,0",
    ]);
  });

  it("jumps over blocked cells, but does not land on them", () => {
    const { cells } = getDestinations({ x: 0, y: 0 }, jump(2), new Set(["1,0"]));
    expect(keys(cells).has("2,0")).toBe(true);
    expect(keys(cells).has("1,0")).toBe(false);
  });

  it("teleports straight to every free cell", () => {
    const { cells, search: result } = getDestinations({ x: 0, y: 0 }, teleport, new Set(["1,0", "0,1"]));
    expect(cells).toHaveLength(boardSize * boardSize - 2);
    expect(buildRoute(result, { x: 9, y: 9 }, MovementMode.Teleport)).toEqual([{ x: 9, y: 9 }]);
  });

  it("has an empty route when staying put", () => {
    const { search: result } = getDestinations({ x: 3, y: 3 }, walk(2), new Set());
    expect(buildRoute(result, { x: 3, y: 3 }, MovementMode.Walk)).toEqual([]);
  });
});

describe("createRocks", () => {
  it("keeps the start positions free and the whole board reachable", () => {
    for (let i = 0; i < 200; i++) {
      const rocks = keys(createRocks());
      expect(rocks.size).toBe(rockCount);
      expect(startPositions.some((start) => rocks.has(toKey(start)))).toBe(false);
      const open = search(startPositions[0], Number.POSITIVE_INFINITY, (key) => rocks.has(key));
      expect(open.size).toBe(boardSize * boardSize - rockCount);
    }
  });
});
