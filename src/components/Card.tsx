import { GamePhase, Owner } from "../App";
import { ActionEffect, CardKind, type CardType, MovementMode } from "../types/CardType";

export function Card({
  card,
  interactive,
  gamePhase,
  lifted,
  dimmed,
  highlighted = false,
  onClick,
}: {
  card: CardType;
  interactive: boolean;
  gamePhase: GamePhase;
  lifted?: boolean; // Overrides the default (gamePhase based) lifted state
  dimmed?: boolean; // Overrides the default (gamePhase based) grayscale state
  highlighted?: boolean; // Adds a highlight ring around the card
  onClick?: () => void;
}) {
  // Phases in which a card of the game stacks is (being) selected
  const isSelectionPhase =
    gamePhase !== GamePhase.Planning &&
    gamePhase !== GamePhase.Picking &&
    gamePhase !== GamePhase.Revealing;

  // During the slot machine the selection moves fast, so the transitions must be fast too
  const isSpinning = gamePhase === GamePhase.Drawing;

  const isDimmed =
    dimmed ?? (isSelectionPhase && (!card.selected || card.owner !== Owner.Game));

  const isLifted =
    lifted ??
    ((card.selected && !isSelectionPhase && card.owner === Owner.Player) ||
      (card.selected && isSelectionPhase && card.owner === Owner.Game));

  // HP effect of an Action Card: damage costs HP, heal gives HP (Shield has no HP effect)
  const hpLabel =
    card.type === CardKind.Action && card.hp
      ? card.effect === ActionEffect.Heal
        ? { text: `+${card.hp} HP`, className: "bg-green-600" }
        : card.effect === ActionEffect.Damage
          ? { text: `-${card.hp} HP`, className: "bg-red-600" }
          : null
      : null;

  // How far a Movement Card moves or an Action Card reaches
  const distanceLabel =
    card.type === CardKind.Movement
      ? card.mode === MovementMode.Teleport
        ? "Anywhere"
        : `${card.steps} steps`
      : card.type === CardKind.Action
        ? `Range ${card.range}`
        : null;

  const faceClasses = `
    flex flex-col justify-center items-center rounded-lg overflow-hidden absolute inset-0
    shadow-lg backface-hidden transition-all duration-1000
    ${interactive ? `group-hover:shadow-lg` : `` /* Add visual feedback on hover */}
    ${isDimmed ? "grayscale" : "" /* Change visability depending on gamePhase */}
    ${isSpinning ? "duration-100!" : ""}
    `;

  return (
    <button
      type="button"
      disabled={!interactive}
      title={card.name}
      className={`
        ${interactive ? `cursor-pointer scale-100 hover:scale-125 hover:z-999!` : ``}
        ${isLifted ? "-top-8 z-999!" : "top-0" /* Highlight the card when it is selected */}
        ${highlighted ? "rounded-lg ring-4 ring-red-500 ring-offset-4 ring-offset-transparent" : "" /* Highlight ring (e.g. rival) */}
        ${card.visible ? "" : "rotate-y-180!" /* Reveal card value if visible */}
        ${isSpinning ? "duration-100!" : ""}
        group flex flex-col relative font-bold aspect-2/3 w-32 rotate-y-0 backface-visible transform-3d transition-all duration-500 z-0
        `}
      onClick={onClick}
    >
      {/* Card Front */}
      <span className={`${faceClasses} bg-amber-50`}>
        <span className="absolute inset-s-2 inset-y-2 w-6 border-2 border-r-0 border-slate-900/50 rounded-s"></span>
        <span className="absolute inset-e-2 inset-y-2 w-6 border-2 border-l-0 border-slate-900/50 rounded-e"></span>
        <span className="absolute top-1 inset-x-8 text-[10px] uppercase text-slate-900/50 leading-tight overflow-hidden whitespace-nowrap text-ellipsis">
          {card.visible ? card.type : "?"}
        </span>
        <span
          className="h-1/2 flex items-center justify-center w-full text-4xl"
          style={{ backgroundColor: card.color }}
        >
          {card.icon}
        </span>
        <span className="p-4 h-1/2 flex flex-col items-center justify-center text-slate-900/50 w-full">
          <span>{card.visible ? card.name : "?"}</span>
          {card.visible && hpLabel && (
            <span className={`mt-1 rounded-full px-2 py-0.5 text-[10px] leading-tight whitespace-nowrap text-white ${hpLabel.className}`}>
              {hpLabel.text}
            </span>
          )}
          {card.visible && distanceLabel && (
            <span className="mt-1 text-[10px] leading-tight whitespace-nowrap">{distanceLabel}</span>
          )}
        </span>
      </span>

      {/* Card Back */}
      <span className={`${faceClasses} bg-amber-50 rotate-y-180 text-4xl`}>
        <span>⁉️</span>
      </span>
    </button>
  );
}
