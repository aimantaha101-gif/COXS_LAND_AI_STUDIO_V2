// Last Team Standing victory evaluation with minute-10 floor and tiebreaker rules.
export const MIN_MATCH_END_SECONDS = 600; // Matches cannot conclude before minute 10.

export type TeamStandingInput = {
  teamId: string;
  teamName: string;
  livingMembers: Array<{ id: string; displayName: string }>;
  objectiveProgress: number;
  foodReserve: number;
  waterReserve: number;
};

export type TeamStanding = TeamStandingInput & {
  combinedReserves: number;
  rank: number;
};

export type MatchOutcome = {
  ended: boolean;
  isDraw: boolean;
  winnerTeamId: string | null;
  winnerTeamName: string | null;
  winningMembers: Array<{ id: string; displayName: string }>;
  reason: string;
  standings: TeamStanding[];
};

export function rankTeams(teams: readonly TeamStandingInput[]): TeamStanding[] {
  const sorted = [...teams]
    .map((t) => ({
      ...t,
      combinedReserves: Math.max(0, t.foodReserve) + Math.max(0, t.waterReserve),
      rank: 0,
    }))
    .sort((a, b) => {
      if (b.livingMembers.length !== a.livingMembers.length) {
        return b.livingMembers.length - a.livingMembers.length;
      }
      if (b.objectiveProgress !== a.objectiveProgress) {
        return b.objectiveProgress - a.objectiveProgress;
      }
      if (b.combinedReserves !== a.combinedReserves) {
        return b.combinedReserves - a.combinedReserves;
      }
      return a.teamId.localeCompare(b.teamId);
    });

  for (let i = 0; i < sorted.length; i++) sorted[i].rank = i + 1;
  return sorted;
}

/**
 * Evaluates Last Team Standing rules:
 * - Never ends before minute 10 (600s).
 * - After minute 10, if only 1 team survives, ends immediately.
 * - If 0 teams survive after minute 10, ends as a Draw.
 * - At time limit, ranks surviving teams by living players -> objectives -> food+water -> teamId.
 */
export function evaluateTeamVictory(
  teams: readonly TeamStandingInput[],
  elapsedSeconds: number,
  durationSeconds: number,
): MatchOutcome {
  const standings = rankTeams(teams);
  const aliveTeams = standings.filter((t) => t.livingMembers.length > 0);
  const effectiveDuration = Math.min(1200, Math.max(MIN_MATCH_END_SECONDS, durationSeconds));

  if (elapsedSeconds < MIN_MATCH_END_SECONDS) {
    return {
      ended: false,
      isDraw: false,
      winnerTeamId: null,
      winnerTeamName: null,
      winningMembers: [],
      reason: 'Match in progress (cannot end before 10:00)',
      standings,
    };
  }

  if (aliveTeams.length === 0) {
    return {
      ended: true,
      isDraw: true,
      winnerTeamId: null,
      winnerTeamName: null,
      winningMembers: [],
      reason: 'All teams eliminated — Draw',
      standings,
    };
  }

  if (aliveTeams.length === 1) {
    const winner = aliveTeams[0];
    return {
      ended: true,
      isDraw: false,
      winnerTeamId: winner.teamId,
      winnerTeamName: winner.teamName,
      winningMembers: [...winner.livingMembers],
      reason: 'Last team standing',
      standings,
    };
  }

  if (elapsedSeconds >= effectiveDuration) {
    const top = aliveTeams[0];
    const runner = aliveTeams[1];
    let reason = 'Time limit reached';
    if (top.livingMembers.length !== runner.livingMembers.length) {
      reason = 'Won on surviving players';
    } else if (top.objectiveProgress !== runner.objectiveProgress) {
      reason = 'Won on objective progress';
    } else if (top.combinedReserves !== runner.combinedReserves) {
      reason = 'Won on combined food and water reserves';
    } else {
      reason = 'Resolved by deterministic tiebreak';
    }
    return {
      ended: true,
      isDraw: false,
      winnerTeamId: top.teamId,
      winnerTeamName: top.teamName,
      winningMembers: [...top.livingMembers],
      reason,
      standings,
    };
  }

  return {
    ended: false,
    isDraw: false,
    winnerTeamId: null,
    winnerTeamName: null,
    winningMembers: [],
    reason: 'Match in progress',
    standings,
  };
}
