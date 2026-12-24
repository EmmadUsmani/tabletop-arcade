import type { ChipValue } from "@tabletop-arcade/shared";

/** Body, stripe and numeral colors. Every value has its own hue. */
export const chipStyles: Record<
  ChipValue,
  { color: string; accent: string; label: string }
> = {
  1: { color: "#ffffff", accent: "#8f6bff", label: "1" },
  5: { color: "#ffd23f", accent: "#ff7a2f", label: "5" },
  25: { color: "#ff5d47", accent: "#ffffff", label: "25" },
  100: { color: "#16c2ac", accent: "#ffffff", label: "100" },
  500: { color: "#ff8ac4", accent: "#ffffff", label: "500" },
  1000: { color: "#2f95ff", accent: "#ffffff", label: "1K" },
  5000: { color: "#1f1140", accent: "#ffd23f", label: "5K" },
};
