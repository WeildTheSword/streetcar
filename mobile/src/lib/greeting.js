/** The part of the day a greeting names: MORNING before noon, AFTERNOON before five, then EVENING. */
export function partOfDay(now = new Date()) {
  const hour = now.getHours();
  if (hour < 12) return "MORNING";
  if (hour < 17) return "AFTERNOON";
  return "EVENING";
}
