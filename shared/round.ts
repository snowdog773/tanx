export const ROUND_DURATION_SECONDS = 60;
export const ROUND_DURATION_MS = ROUND_DURATION_SECONDS * 1000;
export const ROUND_SUMMARY_DURATION_SECONDS = 10;
export const ROUND_SUMMARY_DURATION_MS = ROUND_SUMMARY_DURATION_SECONDS * 1000;

export type RoundScore = {
  username: string;
  kills: number;
  deaths: number;
};

export type RankedScore = RoundScore & {
  id: string;
  rank: number;
};

export function remainingSeconds(milliseconds: number) {
  return Math.ceil(Math.max(0, milliseconds) / 1000);
}

export function rankScores(scores: Iterable<[string, RoundScore]>): RankedScore[] {
  const ranked = [...scores]
    .map(([id, score]) => ({ id, ...score }))
    .sort((a, b) =>
      b.kills - a.kills ||
      a.deaths - b.deaths ||
      a.username.localeCompare(b.username)
    );

  let rank = 0;
  let previousKills = -1;
  let previousDeaths = -1;
  return ranked.map((score, index) => {
    if (score.kills !== previousKills || score.deaths !== previousDeaths) {
      rank = index + 1;
      previousKills = score.kills;
      previousDeaths = score.deaths;
    }
    return { ...score, rank };
  });
}
