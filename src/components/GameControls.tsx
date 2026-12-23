import { GamePhase } from "../App";
import type { GameControlsType } from "../types/GameContolsType";

export function GameControls({ gamePhase, onPlanning, onPicking, onResetRound }: GameControlsType) {
  switch (gamePhase) {
    case GamePhase.Planning:
      return (
          <button type="button" onClick={onPlanning} className="p-4 border-2 cursor-pointer">
            Add cards
          </button>
      );

    case GamePhase.Picking:
      return (
          <button type="button" onClick={onPicking} className="p-4 border-2 cursor-pointer">
            Pick cards
          </button>
      );

    case GamePhase.Revealing:
    case GamePhase.Drawing:
      return (
        <button type="button" disabled={true} className="p-4 border-2 opacity-50">
          Drawing cards…
        </button>
      );

    case GamePhase.AiMove:
    case GamePhase.AiAction:
      return (
        <button type="button" disabled={true} className="p-4 border-2 opacity-50">
          AI Performing action
        </button>
      );

    case GamePhase.PlayerMove:
      return (
        <button type="button" disabled={true} className="p-4 border-2 opacity-50">
          Choose where to move
        </button>
      );

    case GamePhase.Moving:
      return (
        <button type="button" disabled={true} className="p-4 border-2 opacity-50">
          Moving…
        </button>
      );

    case GamePhase.PlayerAction:
      return (
        <button type="button" disabled={true} className="p-4 border-2 opacity-50">
          Choose your target
        </button>
      );

    default: {
      return null;
    }
  }
}