import type { GamePhase } from "../App";
import { Owner } from "../App";
import type { CardType } from "../types/CardType";

import { Card } from "./Card";

export enum CardsListStyle {
  Stacked = "stacked",
  
}

export function CardsList({
  title,
  owner,
  cards,
  interactive,
  gamePhase,
  onClick,
}: {
  title: string,
  owner: Owner,
  cards: CardType[];
  interactive: boolean;
  gamePhase: GamePhase;
  onClick?: (card: CardType) => void;
}) {
  const isStack = owner === Owner.Game;

  return (
    <div className="min-w-0 max-w-full">
      <h2 className="mb-4">{ title }</h2>
      <div className={`
          flex perspective-midrange
          ${ isStack ? "" : "flex-wrap gap-2" }
        `}>
        {cards.map((card, i) => (
          <div key={card.id} className={`
            ${ isStack
              // Stack: every card shows a 40px strip of itself, the last card is shown completely.
              // When there is not enough room the strips shrink, so the cards overlap more instead of wrapping.
              ? i === cards.length - 1 ? "shrink-0" : "w-10 min-w-0 shrink"
              : "" }
          `}>
            <Card card={card} interactive={interactive} gamePhase={gamePhase} onClick={ () => onClick?.(card) }></Card>
          </div>
        ))}
      </div>
    </div>
  );
}
