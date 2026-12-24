const ballColors = [
  "#fffaf2",
  "#ffcb1f",
  "#2b63f5",
  "#ee3a2c",
  "#8b46e0",
  "#ff8420",
  "#0f8a43",
  "#a02a50",
  "#1f1140",
] as const;

export function poolBallColor(number: number) {
  return ballColors[number > 8 ? number - 8 : number] ?? ballColors[0];
}
