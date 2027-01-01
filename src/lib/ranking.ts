import {
  CATEGORIES,
  HOBBY_AREAS,
  MAX_MARK,
  POSITIONS,
  normalizeCompetitionForCategory,
} from "./constants";
import type {
  Category,
  Competition,
  HobbyArea,
  MeritGroup,
  Participant,
  RankPosition,
  RankedParticipant,
} from "./types";

/**
 * Produces the canonical ranking group key:
 * - Hobby Challenge: category + hobbyArea
 * - Mind Master Chess Competition: category only
 */
export function getRankingGroupKey(
  category: Category,
  competition: Competition,
  hobbyArea: HobbyArea | ""
): string {
  const normalizedComp = normalizeCompetitionForCategory(category, competition);
  if (normalizedComp === "Mind Master Chess Competition") {
    return `${category}::CHESS`;
  }
  return `${category}::HOBBY::${hobbyArea || "Unspecified"}`;
}

/**
 * Normalizes a numeric mark to 2 decimals for reliable tie comparison.
 * Returns null if empty, null, undefined, NaN, <= 0, or invalid.
 */
export function getRankableMark(marks: number | null | undefined): number | null {
  if (marks === null || marks === undefined || Number.isNaN(marks)) {
    return null;
  }
  const rounded = Math.round(marks * 100) / 100;
  if (rounded <= 0 || rounded > MAX_MARK) {
    return null;
  }
  return rounded;
}

export function isValidMarkInput(value: number | null | undefined): boolean {
  if (value === null || value === undefined) return true;
  if (Number.isNaN(value)) return false;
  return value >= 0 && value <= MAX_MARK;
}

export function formatMarks(marks: number | null | undefined): string {
  if (marks === null || marks === undefined || Number.isNaN(marks)) {
    return "—";
  }
  const rounded = Math.round(marks * 100) / 100;
  const formatted = Number.isInteger(rounded)
    ? String(rounded)
    : String(rounded).replace(/\.?0+$/, "");
  return `${formatted} / ${MAX_MARK}`;
}

export function parseMarkValue(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim();
  if (!str) return null;
  // Support inputs like "95/100" or "95 / 100"
  const match = str.match(/^-?\d+(\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  if (Number.isNaN(num)) return null;
  if (num < 0 || num > MAX_MARK) return null;
  return Math.round(num * 100) / 100;
}

/**
 * Computes 100% automatic Dense Ranking (First, Second, Third) per group:
 * - Hobby Challenge: grouped by category + hobbyArea
 * - Mind Master Chess Competition: grouped by category only
 * - Ignores empty, null, or 0 marks
 * - Ties share the same position; next unique descending mark takes the next position
 */
export function computeRankings(participants: Participant[]): {
  rankedParticipants: RankedParticipant[];
  rankedMap: Map<string, RankedParticipant>;
  meritGroups: MeritGroup[];
  meritWinners: RankedParticipant[];
} {
  const groups = new Map<string, Participant[]>();

  for (const p of participants) {
    const comp = normalizeCompetitionForCategory(p.category, p.competition);
    const hobbyArea =
      comp === "Mind Master Chess Competition" ? "" : p.hobbyArea;
    const key = getRankingGroupKey(p.category, comp, hobbyArea);
    const list = groups.get(key) ?? [];
    list.push({ ...p, competition: comp, hobbyArea });
    groups.set(key, list);
  }

  const rankedMap = new Map<string, RankedParticipant>();
  const groupStats = new Map<
    string,
    { total: number; marksEntered: number; winners: RankedParticipant[] }
  >();

  for (const [groupKey, members] of groups.entries()) {
    const scored = members
      .map((m) => ({ participant: m, score: getRankableMark(m.marks) }))
      .filter(
        (item): item is { participant: Participant; score: number } =>
          item.score !== null
      )
      .sort((a, b) => b.score - a.score);

    // Distinct descending marks for dense ranking
    const uniqueScores: number[] = [];
    const scoreCounts = new Map<number, number>();
    for (const item of scored) {
      scoreCounts.set(item.score, (scoreCounts.get(item.score) ?? 0) + 1);
      if (
        uniqueScores.length === 0 ||
        uniqueScores[uniqueScores.length - 1] !== item.score
      ) {
        uniqueScores.push(item.score);
      }
    }

    const scoreToPosition = new Map<number, RankPosition>();
    for (let i = 0; i < Math.min(3, uniqueScores.length); i++) {
      scoreToPosition.set(uniqueScores[i], POSITIONS[i]);
    }

    const winners: RankedParticipant[] = [];
    let marksEntered = 0;

    for (const m of members) {
      if (m.marks !== null && m.marks !== undefined && !Number.isNaN(m.marks)) {
        marksEntered++;
      }
      const rankable = getRankableMark(m.marks);
      const position =
        rankable !== null ? scoreToPosition.get(rankable) ?? null : null;
      const isTied =
        position !== null &&
        rankable !== null &&
        (scoreCounts.get(rankable) ?? 0) > 1;

      const ranked: RankedParticipant = {
        ...m,
        position,
        groupKey,
        isTied,
      };
      rankedMap.set(m.id, ranked);
      if (position !== null) {
        winners.push(ranked);
      }
    }

    // Sort winners by rank order (First, Second, Third), then marks desc, then name asc
    winners.sort((a, b) => {
      const posDiff =
        POSITIONS.indexOf(a.position!) - POSITIONS.indexOf(b.position!);
      if (posDiff !== 0) return posDiff;
      const marksDiff = (b.marks ?? 0) - (a.marks ?? 0);
      if (marksDiff !== 0) return marksDiff;
      return a.name.localeCompare(b.name);
    });

    groupStats.set(groupKey, {
      total: members.length,
      marksEntered,
      winners,
    });
  }

  // Produce ordered meritGroups in canonical order:
  // Category order -> Hobby Challenge areas -> Mind Master Chess Competition
  const meritGroups: MeritGroup[] = [];
  for (const category of CATEGORIES) {
    if (category !== "Mentor") {
      for (const area of HOBBY_AREAS) {
        const key = getRankingGroupKey(category, "Hobby Challenge", area);
        const stats = groupStats.get(key);
        if (stats && stats.total > 0) {
          meritGroups.push({
            groupKey: key,
            category,
            competition: "Hobby Challenge",
            hobbyArea: area,
            title: `${category} · ${area}`,
            winners: stats.winners,
            totalParticipants: stats.total,
            marksEnteredCount: stats.marksEntered,
          });
        }
      }
    }

    const chessKey = getRankingGroupKey(
      category,
      "Mind Master Chess Competition",
      ""
    );
    const chessStats = groupStats.get(chessKey);
    if (chessStats && chessStats.total > 0) {
      meritGroups.push({
        groupKey: chessKey,
        category,
        competition: "Mind Master Chess Competition",
        hobbyArea: "",
        title: `${category} · Mind Master Chess Competition`,
        winners: chessStats.winners,
        totalParticipants: chessStats.total,
        marksEnteredCount: chessStats.marksEntered,
      });
    }
  }

  const rankedParticipants = participants.map((p) => rankedMap.get(p.id)!);
  const meritWinners = meritGroups.flatMap((g) => g.winners);

  return {
    rankedParticipants,
    rankedMap,
    meritGroups,
    meritWinners,
  };
}
