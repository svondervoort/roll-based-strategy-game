import type { CardType } from "./CardType";
import type { PlayerType } from "./PlayerType";

export type LogType = {
  id: string;
  timestamp: Date;
  attacker: PlayerType;
  target: PlayerType | null; // Null when the action was lost or skipped
  movementCard: CardType;
  actionCard: CardType;
  blocked?: boolean; // The attack was blocked by a shield
  skipped?: boolean; // The user chose not to use the action
};
