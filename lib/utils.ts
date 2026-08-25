import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Returns accessible inline styles and dot color for tags.
 * If the tag color is very bright (e.g. yellow), it prevents low-contrast text.
 */
export function getTagStyle(color?: string | null) {
  if (!color || !color.startsWith("#")) {
    return {
      style: {},
      className: "bg-muted text-muted-foreground",
      dotStyle: { background: "var(--muted-foreground)" },
    };
  }
  const hex = color.replace("#", "");
  const r = parseInt(hex.substring(0, 2), 16) || 0;
  const g = parseInt(hex.substring(2, 4), 16) || 0;
  const b = parseInt(hex.substring(4, 6), 16) || 0;
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;

  return {
    style: {
      backgroundColor: `${color}22`,
      color: yiq > 165 ? "var(--foreground)" : color,
    },
    className: yiq > 165 ? "font-medium" : "",
    dotStyle: { background: color },
  };
}
