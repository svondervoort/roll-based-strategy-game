import { formatShields } from "../helpers/Helpers";
import type { PlayerType } from "../types/PlayerType";

export function Player({ player }: { player: PlayerType }) {
  const pct = (player.hp / player.maxHp) * 100;

  return (
    <div className="w-full flex flex-col gap-2 p-4 border-b border-gray-500">
      <div>{ player.hp > 0 ? player.icon : '☠️' } {player.name} — {player.hp}/{player.maxHp}{formatShields(player.shields)}</div>
      <div className="h-3 w-full bg-gray-200">
        <div className="h-full transition-all duration-300" style={{ width: `${pct}%`, background: player.color }} />
      </div>
    </div>
  );
}
