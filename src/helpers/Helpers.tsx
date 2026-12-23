import { ActionEffect } from "../types/CardType";
import type { LogType } from "../types/LogType";
import type { RivalType } from "../types/RivalType";

export function randomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Shield indicator for a player, e.g. " 🛡️" or " 🛡️×3" (empty without shields)
export function formatShields(shields: number): string {
  if (shields <= 0) return "";
  return shields === 1 ? " 🛡️" : ` 🛡️×${shields}`;
}

// Random selection of the items: every item has a 50% chance to be included
export function randomSubset<T>(items: T[]): T[] {
  return items.filter(() => Math.random() < 0.5);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}


export const timeFormatter = new Intl.DateTimeFormat('nl-NL', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

// targetId -> attackerId -> number of attacks (Heal and Shield are not counted)
export function getAttackCounts(logItems: LogType[]): Map<string, Map<string, number>> {
  const counts = new Map<string, Map<string, number>>();

  for (const log of logItems) {
    if (!log.target) continue; // Nobody was hit

    // Only attacks count, Heal and Shield do not make you a rival
    if ((log.actionCard.effect ?? ActionEffect.Damage) !== ActionEffect.Damage) continue;

    const perTarget = counts.get(log.target.id) ?? new Map<string, number>();
    perTarget.set(log.attacker.id, (perTarget.get(log.attacker.id) ?? 0) + 1);
    counts.set(log.target.id, perTarget);
  }

  return counts;
}

// targetId -> the attacker who attacked that player the most
export function getRivals(logItems: LogType[]): Map<string, RivalType> {
  const rivals = new Map<string, RivalType>();

  for (const [targetId, attackers] of getAttackCounts(logItems)) {
    let top: RivalType | null = null;
    for (const [attackerId, count] of attackers) {
      if (!top || count > top.count) top = { attackerId, count };
    }
    if (top) rivals.set(targetId, top);
  }

  return rivals;
}