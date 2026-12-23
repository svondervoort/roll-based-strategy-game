import { Owner } from "../App";
import { ActionEffect, CardKind, type CardType, MovementMode } from "../types/CardType";
import { PlayerKind, type PlayerType } from "../types/PlayerType";
import { planAiTurn } from "./AiStrategy";
import { getDestinations, getDistance } from "./Board";

const player = (id: string, overrides: Partial<PlayerType> = {}): PlayerType => ({
  id,
  icon: "",
  name: id,
  color: "",
  hp: 100,
  maxHp: 100,
  kind: PlayerKind.AI,
  shields: 0,
  ...overrides,
});

const action = (effect: ActionEffect, range: number): CardType => ({
  id: "action",
  icon: "",
  name: "",
  color: "",
  type: CardKind.Action,
  owner: Owner.Game,
  visible: true,
  selected: false,
  effect,
  range,
});

const attacker = player("me");
const start = { x: 0, y: 0 };
const plan = (
  actionCard: CardType,
  opponents: PlayerType[],
  positions: Record<string, { x: number; y: number }>,
  rivalId?: string,
) =>
  planAiTurn({
    attacker,
    actionCard,
    cells: getDestinations(start, { steps: 2, mode: MovementMode.Walk }, new Set()).cells,
    opponents,
    positions: { me: start, ...positions },
    rocks: new Set(),
    rivalId,
  });

describe("planAiTurn", () => {
  it("attacks from the maximum range", () => {
    const { destination, target } = plan(action(ActionEffect.Damage, 4), [player("a")], {
      a: { x: 5, y: 0 },
    });
    expect(target?.id).toBe("a");
    expect(getDistance(destination, { x: 5, y: 0 })).toBe(4);
  });

  it("only picks opponents that can be reached, even if the rival is somebody else", () => {
    const { target } = plan(
      action(ActionEffect.Damage, 1),
      [player("near"), player("far", { hp: 1 })],
      { near: { x: 3, y: 0 }, far: { x: 9, y: 9 } },
      "far",
    );
    expect(target?.id).toBe("near");
  });

  it("prefers the rival, but avoids shields", () => {
    const positions = { a: { x: 2, y: 0 }, b: { x: 0, y: 2 } };
    const pistol = action(ActionEffect.Damage, 4);
    expect(plan(pistol, [player("a"), player("b")], positions, "b").target?.id).toBe("b");
    expect(
      plan(pistol, [player("a"), player("b", { shields: 1 })], positions, "b").target?.id,
    ).toBe("a");
  });

  it("walks towards the target when nobody is within range", () => {
    const { destination, target } = plan(action(ActionEffect.Damage, 1), [player("a")], {
      a: { x: 9, y: 0 },
    });
    expect(target).toBeNull();
    expect(destination).toEqual({ x: 2, y: 0 });
  });

  it("uses Heal on itself and moves away", () => {
    const { destination, target } = plan(action(ActionEffect.Heal, 3), [player("a")], {
      a: { x: 1, y: 0 },
    });
    expect(target?.id).toBe("me");
    expect(getDistance(destination, { x: 1, y: 0 })).toBe(3);
  });
});
