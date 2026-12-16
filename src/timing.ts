export type Clock = { started?: number; elapsed: number };
export function elapsed(clock: Clock | undefined, now: number) {
  const saved =
    clock && Number.isFinite(clock.elapsed) && clock.elapsed >= 0
      ? clock.elapsed
      : 0;
  return (
    saved +
    (clock?.started !== undefined && Number.isFinite(clock.started)
      ? Math.max(0, now - clock.started)
      : 0)
  );
}
export function timing(
  clock: Clock | undefined,
  action: string,
  now: number,
): Clock | undefined {
  if (action === "checkpoint") return { elapsed: 0 };
  if (action === "pause" || action === "end")
    return { elapsed: elapsed(clock, now) };
  if (action === "resume" || action === "start")
    return { started: now, elapsed: elapsed(clock, now) };
  return clock;
}
export function minutesLeft(
  clock: Clock | undefined,
  hours: number,
  now: number,
) {
  return Math.max(0, Math.ceil(hours * 60 - elapsed(clock, now) / 60000));
}
