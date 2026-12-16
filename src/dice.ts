export function roll(
  count: number,
  sides: number,
  modifier = 0,
  random = Math.random,
) {
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 1000 ||
    !Number.isInteger(sides) ||
    sides < 2 ||
    sides > 1000000 ||
    !Number.isSafeInteger(modifier) ||
    Math.abs(modifier) > Number.MAX_SAFE_INTEGER - count * sides
  )
    throw new RangeError("Parametri di lancio non validi");
  const rolls = Array.from({ length: count }, () => {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1)
      throw new RangeError("Estrazione non valida");
    return Math.floor(value * sides) + 1;
  });
  return {
    rolls,
    modifier,
    total: rolls.reduce((sum, n) => sum + n, modifier),
  };
}
