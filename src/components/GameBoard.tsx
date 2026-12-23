import { useState } from "react";

import { boardSize, getAllCells, toKey } from "../helpers/Board";
import { formatShields } from "../helpers/Helpers";
import type { Position, PositionsType } from "../types/BoardType";
import type { PlayerType } from "../types/PlayerType";
import type { RivalType } from "../types/RivalType";

const cells = getAllCells();
const cellSize = 100 / boardSize; // Percentage of the board

// Only draws the board and reports clicks, all rules live in App and the helpers
export function GameBoard({
  players,
  positions,
  rocks,
  activePlayer,
  rival,
  destinationKeys,
  rangeKeys,
  isFriendlyAction,
  targetIds,
  chosenTargetId,
  canMove,
  canTarget,
  getRoute,
  onMove,
  onTarget,
}: {
  players: PlayerType[]; // Living players
  positions: PositionsType;
  rocks: Set<string>;
  activePlayer?: PlayerType;
  rival?: RivalType; // Rival of the active player
  destinationKeys: Set<string>; // Cells the active player can move to
  rangeKeys: Set<string>; // Cells within range of the action
  isFriendlyAction: boolean; // Heal and Shield are shown in green, attacks in red
  targetIds: Set<string>;
  chosenTargetId: string | null;
  canMove: boolean;
  canTarget: boolean;
  getRoute: (position: Position) => Position[];
  onMove: (position: Position) => void;
  onTarget: (player: PlayerType) => void;
}) {
  const [hovered, setHovered] = useState<Position | null>(null);
  const routeKeys = new Set(canMove && hovered ? getRoute(hovered).map(toKey) : []);

  return (
    <div className="relative size-full rounded-lg bg-emerald-900 ring-2 ring-emerald-700">
      <div
        className="grid size-full"
        style={{
          gridTemplateColumns: `repeat(${boardSize}, 1fr)`,
          gridTemplateRows: `repeat(${boardSize}, 1fr)`,
        }}
      >
        {cells.map((cell) => {
          const key = toKey(cell);
          const isDestination = destinationKeys.has(key);
          const label = `Column ${cell.x + 1}, row ${cell.y + 1}`;
          const background = routeKeys.has(key)
            ? "bg-amber-300/80"
            : isDestination
              ? "bg-sky-400/40"
              : rangeKeys.has(key)
                ? isFriendlyAction
                  ? "bg-lime-400/50"
                  : "bg-red-500/50"
                : (cell.x + cell.y) % 2 === 0
                  ? "bg-white/5"
                  : "";
          const classes = `flex items-center justify-center border border-emerald-950/40 text-2xl ${background}`;

          return canMove && isDestination ? (
            <button
              key={key}
              type="button"
              aria-label={`Move to ${label}`}
              className={`${classes} cursor-pointer`}
              onPointerEnter={() => setHovered(cell)}
              onPointerLeave={() => setHovered(null)}
              onFocus={() => setHovered(cell)}
              onBlur={() => setHovered(null)}
              onClick={() => onMove(cell)}
            />
          ) : (
            <div key={key} className={classes}>
              {rocks.has(key) ? "🪨" : ""}
            </div>
          );
        })}
      </div>

      {/* Pawns lie on top of the grid, so moving them can be animated */}
      {players.map((player) => {
        const position = positions[player.id];
        const isActive = player.id === activePlayer?.id;
        const isRival = player.id === rival?.attackerId;
        const isTarget = targetIds.has(player.id);
        const isClickable = canTarget && isTarget;
        const isDimmed = targetIds.size > 0 && !isTarget && !isActive;

        return (
          <button
            key={player.id}
            type="button"
            disabled={!isClickable}
            title={player.name}
            aria-label={`${player.name}, ${player.hp} of ${player.maxHp} HP, column ${position.x + 1}, row ${position.y + 1}`}
            className={`absolute p-1 transition-all duration-150 motion-reduce:transition-none
              ${isClickable ? "cursor-pointer hover:scale-125" : "pointer-events-none"}
              ${isActive ? "z-20" : "z-10"}
              ${isDimmed ? "opacity-50" : ""}
              ${chosenTargetId === player.id ? "scale-125" : ""}`}
            style={{
              width: `${cellSize}%`,
              height: `${cellSize}%`,
              left: `${position.x * cellSize}%`,
              top: `${position.y * cellSize}%`,
            }}
            onClick={() => onTarget(player)}
          >
            <span
              className={`relative flex size-full items-center justify-center rounded-full text-2xl shadow-lg
                ${isTarget ? `ring-4 ${isFriendlyAction ? "ring-lime-300" : "ring-red-500"}` : isActive ? "ring-4 ring-white" : ""}`}
              style={{ backgroundColor: player.color }}
            >
              {player.icon}
              <span className="absolute -bottom-1 rounded-full bg-black/80 px-1.5 text-[10px] leading-4 font-bold whitespace-nowrap text-white">
                {player.hp}
                {formatShields(player.shields)}
              </span>
              {isRival && rival && (
                <span className="absolute -top-2 rounded-full bg-red-600 px-1.5 text-[10px] leading-4 font-bold whitespace-nowrap text-white uppercase">
                  Rival {rival.count}×
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
