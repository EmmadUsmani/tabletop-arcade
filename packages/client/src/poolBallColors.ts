const ballColors = [
  "#f8f4de",
  "#ffa000",
  "#114bb8",
  "#cf160d",
  "#60367a",
  "#db7f28",
  "#23794e",
  "#7a302e",
  "#08090e",
] as const;

export function poolBallColor(number: number) {
  return ballColors[number > 8 ? number - 8 : number] ?? ballColors[0];
}
