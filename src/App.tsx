import { type Dispatch, type SetStateAction, useMemo, useState } from "react";

import { BoardDrawer } from "./components/BoardDrawer";
import { CardsList } from "./components/CardsList";
import { GameBoard } from "./components/GameBoard";
import { GameControls } from "./components/GameControls";
import { LogList } from "./components/LogList";
import { Player } from "./components/Player";
import { TurnHeader } from "./components/TurnHeader";

import { planAiTurn } from "./helpers/AiStrategy";
import {
  buildRoute,
  createRocks,
  type Destinations,
  getAllCells,
  getDestinations,
  getDistance,
  startPositions,
  toKey,
} from "./helpers/Board";
import { getRivals, randomInt, randomSubset } from "./helpers/Helpers";

import type { AttackChoiceType } from "./types/AttackChoiceType";
import type { Position, PositionsType } from "./types/BoardType";
import { ActionEffect, CardKind, type CardType, MovementMode } from "./types/CardType";
import type { LogType } from "./types/LogType";
import { PlayerKind, type PlayerType } from "./types/PlayerType";

/********************************************************************************************************************************
 * 🗄️ Fixed data
 *******************************************************************************************************************************/

export enum GamePhase {
  Planning = "planning",
  Picking = "picking",
  Revealing = "revealing",
  Drawing = "drawing",
  AiMove = "aiMove",
  PlayerMove = "playerMove",
  Moving = "moving",
  AiAction = "aiAction",
  PlayerAction = "playerAction",
}

export enum Owner {
  Player = "player",
  Game = "game",
}

const colors = [
  { color: "oklch(63.7% 0.237 25.331)", name: "Red" },
  { color: "oklch(76.8% 0.233 130.85)", name: "Green" },
  { color: "oklch(68.5% 0.169 237.323)", name: "Blue" },
  { color: "oklch(79.5% 0.184 86.047)", name: "Yellow" },
];

// weight: how likely the movement is to end up in a hand (higher = more common)
// Every movement is also once in the base Movement Stack
const movements = [
  { icon: "🚶‍➡️", name: "Walk", steps: 2, mode: MovementMode.Walk, weight: 3 },
  { icon: "🏃‍➡️", name: "Run", steps: 4, mode: MovementMode.Walk, weight: 3 },
  { icon: "🦘", name: "Jump", steps: 3, mode: MovementMode.Jump, weight: 2 },
  {
    icon: "🪄",
    name: "Teleport",
    steps: Number.POSITIVE_INFINITY,
    mode: MovementMode.Teleport,
    weight: 1,
  },
];

type MovementDefinition = (typeof movements)[number];

// weight: how likely the action is to end up in a hand (higher = more common)
// range: maximum distance to the target in cells, counted without diagonals
// Every action is also once in the base Action Stack
const actions = [
  { icon: "👊", name: "Punch", hp: 5, range: 1, effect: ActionEffect.Damage, weight: 3 },
  { icon: "🔫", name: "Pistol", hp: 10, range: 4, effect: ActionEffect.Damage, weight: 3 },
  { icon: "🚀", name: "Rocket", hp: 20, range: 6, effect: ActionEffect.Damage, weight: 3 },
  { icon: "🌟", name: "Special", hp: 50, range: 2, effect: ActionEffect.Damage, weight: 3 },
  { icon: "💊", name: "Heal", hp: 25, range: 3, effect: ActionEffect.Heal, weight: 1 },
  { icon: "🛡️", name: "Shield", hp: null, range: 3, effect: ActionEffect.Shield, weight: 1 },
];

type ActionDefinition = (typeof actions)[number];

const playerDefaults: Omit<PlayerType, "id"> = {
  icon: "🤖",
  name: "",
  color: colors[0].color,
  hp: 100,
  maxHp: 100,
  kind: PlayerKind.AI,
  shields: 0,
};

const cardDefaults: Omit<CardType, "id"> = {
  icon: "⁉️",
  name: "",
  color: "oklch(55.4% 0.046 257.417)",
  visible: true,
  selected: false,
  type: CardKind.Default,
  owner: Owner.Game,
  hp: null,
};

const cardsMaxAmount = 6;
const colorCardChance = 0.35; // Chance that a new hand card is an own color card
const movementCardChance = 0.25; // Chance that a new hand card is a movement card (else an action card)

const aiChoiceDelay = 1200; // Time (ms) before the AI moves and before it shows its chosen target
const stepDuration = 160; // Time (ms) per step on the board
const missDelay = 1500; // Time (ms) to show that nobody is within range
const resolveDelay = 1000; // Time (ms) between choosing a target and resolving the attack
const revealDuration = 1200; // Time (ms) to flip all stack cards before the slot machine starts
const spinMinStep = 60; // Fastest step (ms) of the slot machine
const spinMaxStep = 450; // Slowest (last) step (ms) of the slot machine
const landingPause = 1000; // Time (ms) between the slot machine landing and opening the board

function App() {
  /********************************************************************************************************************************
   * 🗄️ Dynamic data and states
   *******************************************************************************************************************************/

  const initialColorCards = (players: PlayerType[]): CardType[] =>
    players.map((player) =>
      createCard({
        icon: player.icon,
        name: player.name,
        color: player.color,
        type: CardKind.Color,
        playerId: player.id,
      }),
    );

  const initialMovementCards: CardType[] = movements.map((movement) =>
    createMovementCard(movement, Owner.Game),
  );

  const initialActionCards: CardType[] = actions.map((action) =>
    createActionCard(action, Owner.Game),
  );

  const [gamePhase, setGamePhase] = useState<GamePhase>(GamePhase.Planning);
  const [players, setPlayers] = useState<PlayerType[]>(createPlayers());
  const [colorCards, setColorCards] = useState<CardType[]>(
    initialColorCards(players),
  );
  const [movementCards, setMovementCards] =
    useState<CardType[]>(initialMovementCards);
  const [actionCards, setActionCards] =
    useState<CardType[]>(initialActionCards);
  const [playerCards, setPlayerCards] = useState<CardType[]>(() =>
    generatePlayerCards(),
  );
  // The hands of the AI players (playerId -> cards), kept between rounds just like the user's hand
  const [aiHands, setAiHands] = useState<Record<string, CardType[]>>(() =>
    createAiHands(players),
  );
  const [positions, setPositions] = useState<PositionsType>(() => createPositions(players));
  const [rocks, setRocks] = useState<Position[]>(createRocks);
  const [logItems, setLogItems] = useState<LogType[]>([]);
  const [attackChoice, setAttackChoice] = useState<AttackChoiceType | null>(null);

  const userPlayer = players.find((p) => p.kind === PlayerKind.User);

  const livingPlayers = players.filter((p) => p.hp > 0); // Dead players leave the board
  const rockKeys = new Set(rocks.map(toKey));

  // The user wins when they are still alive and every AI is dead
  const userHasWon =
    !!userPlayer &&
    userPlayer.hp > 0 &&
    players.every((p) => p.kind === PlayerKind.User || p.hp <= 0);

  // Per player: who attacked them the most (derived from the log)
  const rivals = useMemo(() => getRivals(logItems), [logItems]);

  /********************************************************************************************************************************
   * ▶️ Setup the Players (User and AI)
   *******************************************************************************************************************************/

  function createPlayers(): PlayerType[] {
    const players: PlayerType[] = [];

    players.push(
      createPlayer({
        name: "You",
        icon: "🧑‍🦱",
        kind: PlayerKind.User,
        color: colors[0].color,
      }),
    );
    players.push(createPlayer({ name: "AI 1", color: colors[1].color }));
    players.push(createPlayer({ name: "AI 2", color: colors[2].color }));
    players.push(createPlayer({ name: "AI 3", color: colors[3].color }));

    return players;
  }

  /********************************************************************************************************************************
   * ▶️ Creates Player objects with default and overwrites
   *******************************************************************************************************************************/

  function createPlayer(overrides: Partial<PlayerType>): PlayerType {
    return {
      ...playerDefaults,
      ...overrides,
      id: crypto.randomUUID(), // fresh unique id per card
    };
  }

  /********************************************************************************************************************************
   * ▶️ Generate random hand cards for a player (defaults to the user): own color cards and (weighted) movement and action cards
   *******************************************************************************************************************************/

  function generatePlayerCards(
    player: PlayerType | undefined = players.find((p) => p.kind === PlayerKind.User),
    count: number = cardsMaxAmount,
  ): CardType[] {
    const cards: CardType[] = [];

    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      if (roll < colorCardChance) {
        cards.push(
          createCard({
            icon: player?.icon,
            name: player?.name,
            color: player?.color,
            type: CardKind.Color,
            owner: Owner.Player,
            playerId: player?.id,
          }),
        );
      } else if (roll < colorCardChance + movementCardChance) {
        cards.push(createMovementCard(pickWeighted(movements), Owner.Player));
      } else {
        cards.push(createActionCard(pickWeighted(actions), Owner.Player));
      }
    }

    return cards;
  }

  /********************************************************************************************************************************
   * ▶️ Keep the cards that were not put in and fill the empty slots with new cards
   *******************************************************************************************************************************/

  function refillHand(hand: CardType[], player: PlayerType | undefined): CardType[] {
    const kept = hand.map((card) => ({ ...card, selected: false }));
    return [...kept, ...generatePlayerCards(player, Math.max(0, cardsMaxAmount - kept.length))];
  }

  /********************************************************************************************************************************
   * ▶️ A full new hand for every AI player
   *******************************************************************************************************************************/

  function createAiHands(currentPlayers: PlayerType[]): Record<string, CardType[]> {
    return Object.fromEntries(
      currentPlayers
        .filter((p) => p.kind === PlayerKind.AI)
        .map((p) => [p.id, generatePlayerCards(p)]),
    );
  }

  /********************************************************************************************************************************
   * ▶️ Random item, rare items (low weight) are picked less often
   *******************************************************************************************************************************/

  function pickWeighted<T extends { weight: number }>(items: T[]): T {
    const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.random() * totalWeight;

    for (const item of items) {
      roll -= item.weight;
      if (roll < 0) return item;
    }

    return items[0];
  }

  /********************************************************************************************************************************
   * ▶️ Creates an Action Card from an action definition
   *******************************************************************************************************************************/

  function createActionCard(action: ActionDefinition, owner: Owner): CardType {
    return createCard({
      icon: action.icon,
      name: action.name,
      type: CardKind.Action,
      owner,
      hp: action.hp,
      effect: action.effect,
      range: action.range,
    });
  }

  /********************************************************************************************************************************
   * ▶️ Creates a Movement Card from a movement definition
   *******************************************************************************************************************************/

  function createMovementCard(movement: MovementDefinition, owner: Owner): CardType {
    return createCard({
      icon: movement.icon,
      name: movement.name,
      type: CardKind.Movement,
      owner,
      steps: movement.steps,
      mode: movement.mode,
    });
  }

  /********************************************************************************************************************************
   * ▶️ Every player starts on a fixed position
   *******************************************************************************************************************************/

  function createPositions(currentPlayers: PlayerType[]): PositionsType {
    return Object.fromEntries(currentPlayers.map((p, i) => [p.id, startPositions[i]]));
  }

  /********************************************************************************************************************************
   * ▶️ Creates Card objects with default and overwrites
   *******************************************************************************************************************************/

  function createCard(overrides: Partial<CardType>): CardType {
    return {
      ...cardDefaults,
      ...overrides,
      id: crypto.randomUUID(), // fresh unique id per card
    };
  }

  /********************************************************************************************************************************
   * ▶️ Update Player Cards with the Selected states
   *******************************************************************************************************************************/

  function selectCard(card: CardType) {
    setPlayerCards((prev) =>
      prev.map((c) => (c.id === card.id ? { ...c, selected: !c.selected } : c)),
    );
  }

  /********************************************************************************************************************************
   * ▶️ Update Log Items
   *******************************************************************************************************************************/

  function addLogItem(entry: Omit<LogType, "id" | "timestamp">) {
    setLogItems((prev) => [
      { id: crypto.randomUUID(), timestamp: new Date(), ...entry },
      ...prev,
    ]);
  }

  /********************************************************************************************************************************
   * ▶️ Add selected Player Cards to the Game Card Stacks
   *******************************************************************************************************************************/

  function planningCards(userCards: CardType[]) {
    // Every living AI puts in a selection of its hand, the rest stays in its hand
    const aiCards: CardType[] = [];
    const nextAiHands = { ...aiHands };

    for (const ai of players.filter((p) => p.kind === PlayerKind.AI && p.hp > 0)) {
      const hand = aiHands[ai.id] ?? [];
      const played = chooseAiCards(hand);
      aiCards.push(...played);
      nextAiHands[ai.id] = hand.filter((card) => !played.includes(card));
    }

    setAiHands(nextAiHands);

    // The user's played cards leave the hand, the rest is kept for the next round
    setPlayerCards((prev) => prev.filter((card) => !card.selected));

    const cards = [...userCards, ...aiCards];

    for (let i = 0; i < cards.length; i++) {
      switch (cards[i].type) {
        case "color":
          setColorCards((prev) => [
            ...prev,
            createCard({
              ...cards[i],
              visible: false,
              selected: false,
              owner: Owner.Game,
            }),
          ]);
          break;
        case "movement":
          setMovementCards((prev) => [
            ...prev,
            createCard({
              ...cards[i],
              visible: false,
              selected: false,
              owner: Owner.Game,
            }),
          ]);
          break;
        case "action":
          setActionCards((prev) => [
            ...prev,
            createCard({
              ...cards[i],
              visible: false,
              selected: false,
              owner: Owner.Game,
            }),
          ]);
          break;
      }
    }
    setGamePhase(GamePhase.Picking);
  }

  /********************************************************************************************************************************
   * ▶️ AI chooses which cards to put in: a random selection of its color cards, movements and normal actions.
   *    The costly Heal and Shield are only risked when it also puts in at least 2 own color cards.
   *******************************************************************************************************************************/

  function chooseAiCards(hand: CardType[]): CardType[] {
    const colorCardsPlayed = randomSubset(hand.filter((card) => card.type === CardKind.Color));

    const actionCardsPlayed = hand
      .filter((card) => card.type === CardKind.Action)
      .filter((card) => {
        const isCostly = card.effect === ActionEffect.Heal || card.effect === ActionEffect.Shield;
        if (isCostly && colorCardsPlayed.length < 2) return false;
        return Math.random() < 0.5;
      });

    const movementCardsPlayed = randomSubset(
      hand.filter((card) => card.type === CardKind.Movement),
    );

    return [...colorCardsPlayed, ...movementCardsPlayed, ...actionCardsPlayed];
  }

  /********************************************************************************************************************************
   * ▶️ Picks a random Card from each Game Stack:
   *    1. Reveal (flip) all cards
   *    2. Run a slot machine through the stacks until the picked cards are selected
   *    3. Open the board
   *******************************************************************************************************************************/

  function pickCards() {
    // Determine the picks up front, the animation lands on these
    const colorPick = randomInt(0, colorCards.length - 1);
    const movementPick = randomInt(0, movementCards.length - 1);
    const actionPick = randomInt(0, actionCards.length - 1);

    const pickedPlayer: PlayerType | undefined = players.find(
      (p) => p.id === colorCards[colorPick].playerId,
    );
    if (!pickedPlayer) return;

    const choice: AttackChoiceType = {
      attacker: pickedPlayer,
      movementCard: movementCards[movementPick],
      actionCard: actionCards[actionPick],
      targetId: null,
    };

    // 1. Reveal all cards (nothing selected yet)
    setGamePhase(GamePhase.Revealing);
    const reveal = (prev: CardType[]) =>
      prev.map((card) => ({ ...card, visible: true, selected: false }));
    setColorCards(reveal);
    setActionCards(reveal);
    setMovementCards(reveal);

    // 2. Slot machine through the stacks, they stop one after the other
    setTimeout(() => {
      setGamePhase(GamePhase.Drawing);
      const colorEnd = spinStack(setColorCards, colorCards.length, colorPick, 16);
      const movementEnd = spinStack(setMovementCards, movementCards.length, movementPick, 19);
      const actionEnd = spinStack(setActionCards, actionCards.length, actionPick, 22);

      // 3. Open the board after a short pause
      setTimeout(
        () => startTurn(choice),
        Math.max(colorEnd, movementEnd, actionEnd) + landingPause,
      );
    }, revealDuration);
  }

  /********************************************************************************************************************************
   * ▶️ Slot machine: move the selection through a stack, slowing down, until it lands on finalIndex.
   *    Returns the time (ms) at which it lands.
   *******************************************************************************************************************************/

  function spinStack(
    setCards: Dispatch<SetStateAction<CardType[]>>,
    length: number,
    finalIndex: number,
    steps: number,
  ): number {
    let time = 0;

    for (let step = 0; step < steps; step++) {
      // Count backwards from the final index, so the last step lands on it
      const index = (((finalIndex - (steps - 1 - step)) % length) + length) % length;
      // Ease out: short steps at the start, long steps at the end
      const progress = step / (steps - 1);
      time += spinMinStep + progress ** 3 * (spinMaxStep - spinMinStep);

      setTimeout(
        () => setCards((prev) => prev.map((card, i) => ({ ...card, selected: i === index }))),
        time,
      );
    }

    return time;
  }

  /********************************************************************************************************************************
   * ▶️ Opens the board for the picked player: first move, then use the action
   *******************************************************************************************************************************/

  function startTurn(choice: AttackChoiceType) {
    const attacker = choice.attacker;
    setAttackChoice(choice);

    // 🧑‍🦱 Player Route - The user picks a cell on the board (see moveUser)
    if (attacker.kind === PlayerKind.User) {
      setGamePhase(GamePhase.PlayerMove);
      return;
    }

    // 🤖 AI Route - Show where the AI can go, move and then use the action
    setGamePhase(GamePhase.AiMove);
    const { destination, target } = planAiTurn({
      attacker,
      actionCard: choice.actionCard,
      cells: getTurnDestinations(choice).cells,
      opponents: livingPlayers.filter((p) => p.id !== attacker.id),
      positions,
      rocks: rockKeys,
      rivalId: rivals.get(attacker.id)?.attackerId,
    });

    setTimeout(() => {
      movePlayer(choice, destination, () => {
        setGamePhase(GamePhase.AiAction);
        if (!target) {
          setTimeout(() => resolveAction(choice, null), missDelay);
          return;
        }
        setTimeout(() => setAttackChoice({ ...choice, targetId: target.id }), aiChoiceDelay);
        setTimeout(() => resolveAction(choice, target), aiChoiceDelay + resolveDelay);
      });
    }, aiChoiceDelay);
  }

  /********************************************************************************************************************************
   * ▶️ Where the picked player can go with the picked Movement Card
   *******************************************************************************************************************************/

  function getTurnDestinations(choice: AttackChoiceType): Destinations {
    const others = livingPlayers.filter((p) => p.id !== choice.attacker.id);
    const blocked = new Set([...rockKeys, ...others.map((p) => toKey(positions[p.id]))]);

    return getDestinations(
      positions[choice.attacker.id],
      {
        steps: choice.movementCard.steps ?? 0,
        mode: choice.movementCard.mode ?? MovementMode.Walk,
      },
      blocked,
    );
  }

  function getTurnRoute(choice: AttackChoiceType, destination: Position): Position[] {
    return buildRoute(
      getTurnDestinations(choice).search,
      destination,
      choice.movementCard.mode ?? MovementMode.Walk,
    );
  }

  /********************************************************************************************************************************
   * ▶️ Walk the route cell by cell, onArrive is called after the last step
   *******************************************************************************************************************************/

  function movePlayer(choice: AttackChoiceType, destination: Position, onArrive: () => void) {
    const route = getTurnRoute(choice, destination);
    setGamePhase(GamePhase.Moving);

    route.forEach((position, i) => {
      setTimeout(
        () => setPositions((prev) => ({ ...prev, [choice.attacker.id]: position })),
        i * stepDuration,
      );
    });
    setTimeout(onArrive, route.length * stepDuration);
  }

  /********************************************************************************************************************************
   * ▶️ The user picks a cell on the board
   *******************************************************************************************************************************/

  function moveUser(destination: Position) {
    if (gamePhase !== GamePhase.PlayerMove || !attackChoice) return;

    movePlayer(attackChoice, destination, () => {
      setGamePhase(GamePhase.PlayerAction);
      // Nobody within range: the action is lost
      if (getTargets(attackChoice, destination).length === 0) {
        setTimeout(() => resolveAction(attackChoice, null), missDelay);
      }
    });
  }

  /********************************************************************************************************************************
   * ▶️ Possible targets within range of the given position. Damage can only be done to other living players,
   *    Heal and Shield can also be used on yourself.
   *******************************************************************************************************************************/

  function getTargets(choice: AttackChoiceType, from: Position): PlayerType[] {
    return livingPlayers.filter((p) => {
      if (p.id === choice.attacker.id) return choice.actionCard.effect !== ActionEffect.Damage;
      return getDistance(from, positions[p.id]) <= (choice.actionCard.range ?? 0);
    });
  }

  /********************************************************************************************************************************
   * ▶️ The user picks a target on the board, or skips the action
   *******************************************************************************************************************************/

  function selectTarget(target: PlayerType) {
    if (gamePhase !== GamePhase.PlayerAction) return;
    if (!attackChoice || attackChoice.targetId !== null) return;

    setAttackChoice({ ...attackChoice, targetId: target.id });
    setTimeout(() => resolveAction(attackChoice, target), resolveDelay);
  }

  function skipAction() {
    if (gamePhase !== GamePhase.PlayerAction) return;
    if (!attackChoice || attackChoice.targetId !== null) return;

    resolveAction(attackChoice, null, true);
  }

  /********************************************************************************************************************************
   * ▶️ Apply the action (damage, heal or shield), update the log and start a new round.
   *    Without a target the action has no effect.
   *******************************************************************************************************************************/

  function resolveAction(choice: AttackChoiceType, target: PlayerType | null, skipped = false) {
    const effect = choice.actionCard.effect ?? ActionEffect.Damage;
    const amount = choice.actionCard.hp ?? 0;
    const blocked = effect === ActionEffect.Damage && !!target && target.shields > 0;

    const nextPlayers = players.map((p) => {
      if (p.id !== target?.id) return p;

      switch (effect) {
        case ActionEffect.Heal:
          return { ...p, hp: Math.min(p.maxHp, p.hp + amount) };
        case ActionEffect.Shield:
          return { ...p, shields: p.shields + 1 };
        default:
          // A shield blocks the attack completely, one shield is used up
          return blocked
            ? { ...p, shields: p.shields - 1 }
            : { ...p, hp: Math.max(0, p.hp - amount) };
      }
    });

    setPlayers(nextPlayers);
    addLogItem({
      attacker: choice.attacker,
      movementCard: choice.movementCard,
      actionCard: choice.actionCard,
      target,
      blocked,
      skipped,
    });
    setAttackChoice(null);
    resetRound(nextPlayers);
  }

  /********************************************************************************************************************************
   * ▶️ Reset all Card stacks for a new round (dead players can no longer be picked)
   *******************************************************************************************************************************/

  function resetRound(currentPlayers: PlayerType[] = players) {
    setColorCards(initialColorCards(currentPlayers.filter((p) => p.hp > 0)));
    setMovementCards(initialMovementCards);
    setActionCards(initialActionCards);
    // Hands are kept, only the empty slots are filled with new cards
    const user = currentPlayers.find((p) => p.kind === PlayerKind.User);
    setPlayerCards((prev) => refillHand(prev, user));
    setAiHands((prev) =>
      Object.fromEntries(
        Object.entries(prev).map(([playerId, hand]) => [
          playerId,
          refillHand(
            hand,
            currentPlayers.find((p) => p.id === playerId),
          ),
        ]),
      ),
    );
    setGamePhase(GamePhase.Planning);
  }

  /********************************************************************************************************************************
   * ▶️ Start a completely new game
   *******************************************************************************************************************************/

  function restartGame() {
    const newPlayers = createPlayers();
    setPlayers(newPlayers);
    setPositions(createPositions(newPlayers));
    setRocks(createRocks());
    setColorCards(initialColorCards(newPlayers));
    setMovementCards(initialMovementCards);
    setActionCards(initialActionCards);
    setPlayerCards(generatePlayerCards(newPlayers.find((p) => p.kind === PlayerKind.User)));
    setAiHands(createAiHands(newPlayers));
    setLogItems([]); // Also resets the rivals, as they are derived from the log
    setAttackChoice(null);
    setGamePhase(GamePhase.Planning);
  }

  /********************************************************************************************************************************
   * ▶️ What the board shows in the current phase
   *******************************************************************************************************************************/

  const isMovePhase = gamePhase === GamePhase.PlayerMove || gamePhase === GamePhase.AiMove;
  const isActionPhase = gamePhase === GamePhase.PlayerAction || gamePhase === GamePhase.AiAction;

  const destinations = attackChoice && isMovePhase ? getTurnDestinations(attackChoice).cells : [];
  const activePosition = attackChoice && positions[attackChoice.attacker.id];
  const targets =
    attackChoice && activePosition && isActionPhase ? getTargets(attackChoice, activePosition) : [];
  const rangeCells =
    attackChoice && activePosition && isActionPhase
      ? getAllCells().filter(
          (cell) => getDistance(cell, activePosition) <= (attackChoice.actionCard.range ?? 0),
        )
      : [];
  const canTarget =
    gamePhase === GamePhase.PlayerAction && targets.length > 0 && attackChoice?.targetId === null;

  function getBoardMessage(): string {
    if (!attackChoice) return "Game board";
    const isUser = attackChoice.attacker.kind === PlayerKind.User;
    const name = attackChoice.attacker.name;

    if (isMovePhase) return isUser ? "Choose where to move" : `${name} is choosing where to move…`;
    if (!isActionPhase) return isUser ? "You are moving…" : `${name} is moving…`;
    if (targets.length === 0) return "Nobody within range, the action is lost";
    return isUser ? "Choose your target" : `${name} is choosing a target…`;
  }

  /********************************************************************************************************************************
   * 🖼️ Renders the app
   *******************************************************************************************************************************/

  return (
    <main className="flex h-screen w-screen">
      <section className="relative w-3/4 flex flex-col pl-10 bg-emerald-950 text-white">
        <div className="flex grow">
          <div className="flex w-1/3 min-w-0 items-center justify-center px-4">
            <CardsList
              title="Color Stack"
              owner={Owner.Game}
              cards={colorCards}
              interactive={false}
              gamePhase={gamePhase}
            ></CardsList>
          </div>
          <div className="flex w-1/3 min-w-0 items-center justify-center px-4">
            <CardsList
              title="Movement Stack"
              owner={Owner.Game}
              cards={movementCards}
              interactive={false}
              gamePhase={gamePhase}
            ></CardsList>
          </div>
          <div className="flex w-1/3 min-w-0 items-center justify-center px-4">
            <CardsList
              title="Action Stack"
              owner={Owner.Game}
              cards={actionCards}
              interactive={false}
              gamePhase={gamePhase}
            ></CardsList>
          </div>
        </div>
        <div className="">
          <div className="flex flex-col gap-8 p-4">
            <GameControls
              gamePhase={gamePhase}
              onPlanning={() =>
                planningCards(playerCards.filter((card) => card.selected))
              }
              onPicking={pickCards}
              onResetRound={() => resetRound()}
            />
          </div>

          <div className="p-4">
            <CardsList
              title="Player Cards"
              owner={Owner.Player}
              cards={playerCards}
              interactive={gamePhase === GamePhase.Planning}
              gamePhase={gamePhase}
              onClick={(card) => selectCard(card)}
            ></CardsList>
          </div>
        </div>

        <BoardDrawer
          forceOpen={attackChoice !== null}
          header={
            <TurnHeader choice={attackChoice} message={getBoardMessage()}>
              {gamePhase === GamePhase.PlayerMove && activePosition && (
                <button
                  type="button"
                  onClick={() => moveUser(activePosition)}
                  className="shrink-0 cursor-pointer border-2 px-4 py-2"
                >
                  Stay here
                </button>
              )}
              {canTarget && (
                <button
                  type="button"
                  onClick={skipAction}
                  className="shrink-0 cursor-pointer border-2 px-4 py-2"
                >
                  Skip action
                </button>
              )}
            </TurnHeader>
          }
        >
          <GameBoard
            players={livingPlayers}
            positions={positions}
            rocks={rockKeys}
            activePlayer={attackChoice?.attacker}
            rival={attackChoice ? rivals.get(attackChoice.attacker.id) : undefined}
            destinationKeys={new Set(destinations.map(toKey))}
            rangeKeys={new Set(rangeCells.map(toKey))}
            isFriendlyAction={
              attackChoice?.actionCard.effect === ActionEffect.Heal ||
              attackChoice?.actionCard.effect === ActionEffect.Shield
            }
            targetIds={new Set(targets.map((p) => p.id))}
            chosenTargetId={attackChoice?.targetId ?? null}
            canMove={gamePhase === GamePhase.PlayerMove}
            canTarget={canTarget}
            getRoute={(position) => (attackChoice ? getTurnRoute(attackChoice, position) : [])}
            onMove={moveUser}
            onTarget={selectTarget}
          />
        </BoardDrawer>

        {userPlayer && userPlayer.hp <= 0 ? (
          <dialog className="flex items-center justify-center absolute inset-0 z-1001 w-full h-full flex-col gap-4 bg-black/70 backdrop-blur-md text-white">
            <span className="text-9xl">☠️</span>
            <strong className="text-2xl">You died</strong>
            <button type="button" onClick={restartGame} className="p-4 border-2 cursor-pointer">
              Play again
            </button>
          </dialog>
        ) : (
          ""
        )}

        {userHasWon ? (
          <dialog className="flex items-center justify-center absolute inset-0 z-1001 w-full h-full flex-col gap-4 bg-black/70 backdrop-blur-md text-white">
            <span className="text-9xl">🏆</span>
            <strong className="text-2xl">You won</strong>
            <button type="button" onClick={restartGame} className="p-4 border-2 cursor-pointer">
              Play again
            </button>
          </dialog>
        ) : (
          ""
        )}
      </section>
      <aside className="w-1/4 flex flex-col border-l bg-amber-50">
        <div>
          <h2 className="p-4">Players</h2>
          {players.map((player) => (
            <Player key={player.id} player={player} />
          ))}
        </div>

        <LogList items={logItems}></LogList>
      </aside>
    </main>
  );
}

export default App;
