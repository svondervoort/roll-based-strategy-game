import { type GamePhase, Owner } from "../App";
import type { AttackChoiceType } from "../types/AttackChoiceType";
import { CardKind, type CardType } from "../types/CardType";
import { PlayerKind, type PlayerType } from "../types/PlayerType";
import type { RivalType } from "../types/RivalType";

import { Card } from "./Card";

function playerToCard(player: PlayerType, selected: boolean): CardType {
  return {
    id: player.id,
    icon: player.icon,
    name: player.name,
    color: player.color,
    type: CardKind.Color,
    owner: Owner.Game,
    visible: true,
    selected,
    playerId: player.id,
  };
}

export function AttackOverlay({
  choice,
  targets,
  rival,
  interactive,
  gamePhase,
  onSelect,
}: {
  choice: AttackChoiceType;
  targets: PlayerType[];
  rival?: RivalType;
  interactive: boolean;
  gamePhase: GamePhase;
  onSelect: (target: PlayerType) => void;
}) {
  const { attacker, actionCard, targetId } = choice;
  const isUser = attacker.kind === PlayerKind.User;

  return (
    <div className="absolute inset-0 z-1000 flex flex-col items-center justify-center gap-16 bg-black/70 backdrop-blur-md text-white">
      {/* Picked player and action */}
      <div className="flex flex-col items-center gap-4">
        <h2>{isUser ? "Choose who to attack" : `${attacker.name} is choosing a target…`}</h2>
        <div className="flex items-center gap-6">
          <Card
            card={playerToCard(attacker, false)}
            interactive={false}
            gamePhase={gamePhase}
            lifted={false}
            dimmed={false}
          />
          <span className="text-4xl">⚔️</span>
          <Card
            card={{ ...actionCard, visible: true }}
            interactive={false}
            gamePhase={gamePhase}
            lifted={false}
            dimmed={false}
          />
        </div>
      </div>

      {/* Possible targets */}
      <div className="flex gap-8 perspective-midrange">
        {targets.map((target) => {
          const isChosen = target.id === targetId;
          const isRival = target.id === rival?.attackerId;
          return (
            <div key={target.id} className="flex flex-col items-center gap-2">
              <Card
                card={playerToCard(target, isChosen)}
                interactive={interactive}
                gamePhase={gamePhase}
                lifted={isChosen}
                dimmed={targetId !== null && !isChosen}
                highlighted={isRival}
                onClick={() => onSelect(target)}
              />
              <span className="text-sm">
                {target.hp}/{target.maxHp} HP
              </span>
              {isRival && rival && (
                <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold uppercase">
                  Rival · {rival.count}×
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
