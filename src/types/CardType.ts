import type { Owner } from "../App";

export enum CardKind {
  Default = "default",
  Color = "color",
  Movement = "movement",
  Action = "action",
}

export enum ActionEffect {
  Damage = "damage",
  Heal = "heal",
  Shield = "shield",
}

export enum MovementMode {
  Walk = "walk", // Has to go around rocks and other players
  Jump = "jump", // Passes over rocks and other players
  Teleport = "teleport", // Straight to any free cell
}

export type CardType = {
  id: string;
  icon: string;
  name: string;
  color: string;
  type: CardKind;
  owner: Owner;
  visible: boolean;
  selected: boolean;
  hp?: number | null;
  effect?: ActionEffect;
  range?: number; // Action Card: maximum distance to the target
  steps?: number; // Movement Card: maximum number of steps
  mode?: MovementMode; // Movement Card: how it moves
  playerId?: string;
};
