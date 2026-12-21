import type { CardType } from "./CardType";
import type { PlayerType } from "./PlayerType";

export type AttackChoiceType = {
  attacker: PlayerType;
  movementCard: CardType;
  actionCard: CardType;
  targetId: string | null;
};
