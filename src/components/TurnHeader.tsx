import type { ReactNode } from "react";

import type { AttackChoiceType } from "../types/AttackChoiceType";
import { ActionEffect, type CardType, MovementMode } from "../types/CardType";

function describeAction({ effect, hp, range }: CardType): string {
  const result =
    effect === ActionEffect.Heal ? `+${hp} HP` : effect === ActionEffect.Shield ? "" : `-${hp} HP`;
  return [result, `range ${range}`].filter(Boolean).join(", ");
}

function describeMovement({ mode, steps }: CardType): string {
  return mode === MovementMode.Teleport ? "any free cell" : `max ${steps} steps`;
}

// The picked movement and action, what is expected now and an optional button
export function TurnHeader({
  choice,
  message,
  children,
}: {
  choice: AttackChoiceType | null;
  message: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-20 shrink-0 items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        <h2 aria-live="polite">{message}</h2>
        {choice && (
          <div className="flex flex-wrap gap-2 text-sm">
            <span
              className="rounded-full px-3 py-1 font-bold text-slate-900"
              style={{ backgroundColor: choice.attacker.color }}
            >
              {choice.attacker.icon} {choice.attacker.name}
            </span>
            {[
              { card: choice.movementCard, description: describeMovement(choice.movementCard) },
              { card: choice.actionCard, description: describeAction(choice.actionCard) },
            ].map(({ card, description }) => (
              <span key={card.id} className="rounded-full bg-white/15 px-3 py-1">
                {card.icon} <strong>{card.name}</strong> · {description}
              </span>
            ))}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
