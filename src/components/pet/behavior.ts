export const quietTime = 30000;

export function afterIdle(hour: number, quiet: number, roll: number) {
  if (quiet >= quietTime) return "coding";
  const sleep = hour >= 23 || hour < 6 ? 0.5 : 0.15;
  if (roll < sleep) return "sleeping";
  return roll < sleep + 0.22 ? "music" : "walking";
}

export function nextPoke(count: number, gap: number) {
  return gap <= 700 ? Math.min(count + 1, 3) : 1;
}
