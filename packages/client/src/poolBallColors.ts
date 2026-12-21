const ballColors = [
  "#f8f4de",
  "#e7b42e",
  "#27579a",
  "#b63329",
  "#60367a",
  "#db7f28",
  "#23794e",
  "#7a302e",
  "#252524",
] as const;

export function poolBallColor(number: number) {
  return ballColors[number > 8 ? number - 8 : number] ?? ballColors[0];
}
