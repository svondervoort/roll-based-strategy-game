import type { Position, PositionsType } from "../types/BoardType";
import { ActionEffect, type CardType } from "../types/CardType";
import type { PlayerType } from "../types/PlayerType";

import { getDistance, search, toKey } from "./Board";

// Only the opponents with the fewest shields are considered,
// of those the rival (if included), otherwise the one with the lowest HP
export function choosePreferredTarget(
  targets: PlayerType[],
  rivalId: string | undefined,
): PlayerType {
  const fewestShields = Math.min(...targets.map((p) => p.shields));
  const candidates = targets.filter((p) => p.shields === fewestShields);

  return (
    candidates.find((p) => p.id === rivalId) ??
    candidates.reduce((lowest, p) => (p.hp < lowest.hp ? p : lowest))
  );
}

// The first cell with the highest score. Cells are sorted nearest first, so ties go to the shortest move.
function pickBest(cells: Position[], score: (cell: Position) => number): Position {
  return cells.reduce((best, cell) => (score(cell) > score(best) ? cell : best));
}

// Where the AI moves to and who it then uses its action on (null: nobody within range)
export function planAiTurn({
  attacker,
  actionCard,
  cells,
  opponents,
  positions,
  rocks,
  rivalId,
}: {
  attacker: PlayerType;
  actionCard: CardType;
  cells: Position[]; // Cells the AI can move to
  opponents: PlayerType[]; // Living opponents
  positions: PositionsType;
  rocks: Set<string>;
  rivalId: string | undefined;
}): { destination: Position; target: PlayerType | null } {
  const distanceToNearest = (cell: Position) =>
    Math.min(...opponents.map((p) => getDistance(cell, positions[p.id])));

  // Heal / Shield: use it on itself and stay away from the others
  if (actionCard.effect !== ActionEffect.Damage) {
    return { destination: pickBest(cells, distanceToNearest), target: attacker };
  }

  const isInRange = (cell: Position, player: PlayerType) =>
    getDistance(cell, positions[player.id]) <= (actionCard.range ?? 0);

  // Damage: attack from the cell that is the furthest away from everybody
  const hittable = opponents.filter((p) => cells.some((cell) => isInRange(cell, p)));
  if (hittable.length > 0) {
    const target = choosePreferredTarget(hittable, rivalId);
    const destination = pickBest(
      cells.filter((cell) => isInRange(cell, target)),
      distanceToNearest,
    );
    return { destination, target };
  }

  // Nobody can be hit: walk towards the preferred target, measured around the rocks
  const goal = choosePreferredTarget(opponents, rivalId);
  const route = search(positions[goal.id], Number.POSITIVE_INFINITY, (key) => rocks.has(key));
  const destination = pickBest(
    cells,
    (cell) => -(route.get(toKey(cell))?.steps ?? Number.POSITIVE_INFINITY),
  );
  return { destination, target: null };
}
