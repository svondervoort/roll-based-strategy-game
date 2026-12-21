import { type Dispatch, type SetStateAction, useMemo, useState } from "react";

import { AttackOverlay } from "./components/AttackOverlay";
import { CardsList } from "./components/CardsList";
import { GameControls } from "./components/GameControls";
import { LogList } from "./components/LogList";
import { Player } from "./components/Player";

import { getRivals, randomInt, randomSubset } from "./helpers/Helpers";

import type { AttackChoiceType } from "./types/AttackChoiceType";
import { CardKind, type CardType } from "./types/CardType";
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

const movements = [
  { icon: "🚶‍➡️", name: "Walk" },
  { icon: "🏃‍➡️", name: "Run" },
  { icon: "🦘", name: "Jump" },
  { icon: "🪄", name: "Teleport" },
];

const actions = [
  { icon: "👊", name: "Punch", hp: 5 },
  { icon: "🔫", name: "Pistol", hp: 10 },
  { icon: "🚀", name: "Rocket", hp: 20 },
  { icon: "🌟", name: "Special", hp: 50 },
];

const playerDefaults: Omit<PlayerType, "id"> = {
  icon: "🤖",
  name: "",
  color: colors[0].color,
  hp: 100,
  maxHp: 100,
  kind: PlayerKind.AI,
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

const aiChoiceDelay = 1500; // Time (ms) before the AI shows its chosen target
const resolveDelay = 1000; // Time (ms) between choosing a target and resolving the attack
const revealDuration = 1200; // Time (ms) to flip all stack cards before the slot machine starts
const spinMinStep = 60; // Fastest step (ms) of the slot machine
const spinMaxStep = 450; // Slowest (last) step (ms) of the slot machine
const landingPause = 1000; // Time (ms) between the slot machine landing and opening the overlay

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
    createCard({
      icon: movement.icon,
      name: movement.name,
      type: CardKind.Movement,
    }),
  );

  const initialActionCards: CardType[] = actions.map((action) =>
    createCard({
      icon: action.icon,
      name: action.name,
      type: CardKind.Action,
      hp: action.hp,
    }),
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
  const [logItems, setLogItems] = useState<LogType[]>([]);
  const [attackChoice, setAttackChoice] = useState<AttackChoiceType | null>(null);

  const userPlayer = players.find((p) => p.kind === PlayerKind.User);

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
   * ▶️ Generate a random collection of cards for a player (defaults to the user)
   *******************************************************************************************************************************/

  function generatePlayerCards(
    player: PlayerType | undefined = players.find((p) => p.kind === PlayerKind.User),
  ): CardType[] {
    const cards: CardType[] = [];
    const playerCardsCount = randomInt(1, cardsMaxAmount / 2);
    const remainingCardsCount = cardsMaxAmount - playerCardsCount;
    // Create Player Cards
    for (let i = 0; i < playerCardsCount; i++) {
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
    }
    // Fill remaining slots with Action Cards
    for (let i = 0; i < remainingCardsCount; i++) {
      // Select a random action from the possible actions
      const action = actions[randomInt(0, actions.length - 1)];
      cards.push(
        createCard({
          icon: action.icon,
          name: action.name,
          type: CardKind.Action,
          owner: Owner.Player,
          hp: action.hp,
        }),
      );
    }

    return cards;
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
    // Every living AI gets its own hand and puts in a random selection of it
    const aiCards = players
      .filter((p) => p.kind === PlayerKind.AI && p.hp > 0)
      .flatMap((p) => randomSubset(generatePlayerCards(p)));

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
   * ▶️ Picks a random Card from each Game Stack:
   *    1. Reveal (flip) all cards
   *    2. Run a slot machine through the stacks until the picked cards are selected
   *    3. Open the attack overlay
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
    setMovementCards((prev) =>
      prev.map((card, i) => ({ ...card, visible: true, selected: i === movementPick })),
    );

    // 2. Slot machine through the stacks, the action stack stops a bit later than the color stack
    setTimeout(() => {
      setGamePhase(GamePhase.Drawing);
      const colorEnd = spinStack(setColorCards, colorCards.length, colorPick, 16);
      const actionEnd = spinStack(setActionCards, actionCards.length, actionPick, 22);

      // 3. Open the overlay after a short pause
      setTimeout(() => startAttack(choice), Math.max(colorEnd, actionEnd) + landingPause);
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
   * ▶️ Opens the attack overlay for the picked player
   *******************************************************************************************************************************/

  function startAttack(choice: AttackChoiceType) {
    const attacker = choice.attacker;

    /******************************************************************************************************************************
     * 🤖 AI Route - Attack the rival first, else attack the player with the lowest HP
     *****************************************************************************************************************************/
    if (attacker.kind === PlayerKind.AI) {
      const opponents = getOpponents(attacker);
      if (opponents.length === 0) return;

      setGamePhase(GamePhase.AiAction);
      setAttackChoice(choice);

      const target = chooseAiTarget(attacker, opponents);
      // Show the chosen target, then resolve the attack
      setTimeout(() => setAttackChoice({ ...choice, targetId: target.id }), aiChoiceDelay);
      setTimeout(() => resolveAttack(choice, target), aiChoiceDelay + resolveDelay);

      /******************************************************************************************************************************
       * 🧑‍🦱 Player Route - Let the player pick who to attack in the overlay
       *****************************************************************************************************************************/
    } else if (attacker.kind === PlayerKind.User) {
      setGamePhase(GamePhase.PlayerAction);
      setAttackChoice(choice);
    }
  }

  /********************************************************************************************************************************
   * ▶️ All living players except the attacker
   *******************************************************************************************************************************/

  function getOpponents(attacker: PlayerType): PlayerType[] {
    return players.filter((p) => p.id !== attacker.id && p.hp > 0);
  }

  /********************************************************************************************************************************
   * ▶️ AI target: its rival (if still alive), otherwise the opponent with the lowest HP
   *******************************************************************************************************************************/

  function chooseAiTarget(attacker: PlayerType, opponents: PlayerType[]): PlayerType {
    const rivalId = rivals.get(attacker.id)?.attackerId;
    const rival = opponents.find((p) => p.id === rivalId);
    if (rival) return rival;

    return opponents.reduce((lowest, p) => (p.hp < lowest.hp ? p : lowest));
  }

  /********************************************************************************************************************************
   * ▶️ The user picks a target in the overlay
   *******************************************************************************************************************************/

  function selectTarget(target: PlayerType) {
    if (gamePhase !== GamePhase.PlayerAction) return;
    if (!attackChoice || attackChoice.targetId !== null) return;

    setAttackChoice({ ...attackChoice, targetId: target.id });
    setTimeout(() => resolveAttack(attackChoice, target), resolveDelay);
  }

  /********************************************************************************************************************************
   * ▶️ Apply the damage, update the log and start a new round
   *******************************************************************************************************************************/

  function resolveAttack(choice: AttackChoiceType, target: PlayerType) {
    const damage = choice.actionCard.hp ?? 0;
    const nextPlayers = players.map((p) =>
      p.id === target.id ? { ...p, hp: Math.max(0, p.hp - damage) } : p,
    );

    setPlayers(nextPlayers);
    addLogItem({
      attacker: choice.attacker,
      movementCard: choice.movementCard,
      actionCard: choice.actionCard,
      target,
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
    setPlayerCards(generatePlayerCards());
    setGamePhase(GamePhase.Planning);
  }

  /********************************************************************************************************************************
   * ▶️ Start a completely new game
   *******************************************************************************************************************************/

  function restartGame() {
    const newPlayers = createPlayers();
    setPlayers(newPlayers);
    setColorCards(initialColorCards(newPlayers));
    setMovementCards(initialMovementCards);
    setActionCards(initialActionCards);
    setPlayerCards(generatePlayerCards(newPlayers.find((p) => p.kind === PlayerKind.User)));
    setLogItems([]); // Also resets the rivals, as they are derived from the log
    setAttackChoice(null);
    setGamePhase(GamePhase.Planning);
  }

  /********************************************************************************************************************************
   * 🖼️ Renders the app
   *******************************************************************************************************************************/

  return (
    <main className="flex h-screen w-screen">
      <section className="relative w-3/4 flex flex-col bg-emerald-950 text-white">
        <div className="flex grow gap-8">
          <div className="flex w-1/2 items-center justify-center">
            <CardsList
              title="Color Stack"
              owner={Owner.Game}
              cards={colorCards}
              interactive={false}
              gamePhase={gamePhase}
            ></CardsList>
          </div>
          <div className="flex w-1/2 items-center justify-center">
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

        {attackChoice && (
          <AttackOverlay
            choice={attackChoice}
            targets={getOpponents(attackChoice.attacker)}
            rival={rivals.get(attackChoice.attacker.id)}
            interactive={gamePhase === GamePhase.PlayerAction && attackChoice.targetId === null}
            gamePhase={gamePhase}
            onSelect={selectTarget}
          />
        )}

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
