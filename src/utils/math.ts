export function randomRange([min, max]: readonly [number, number]): number {
  return min + Math.random() * (max - min);
}
