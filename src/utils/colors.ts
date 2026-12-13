// 36 distinct high-contrast accessible colors + Golden-Angle HSL fallback
// Ensures NO two employees (active or old) share the same color label.

export const CURATED_EMPLOYEE_COLORS: readonly string[] = [
  '#059669', // Emerald
  '#2563EB', // Royal Blue
  '#D97706', // Amber Gold
  '#7C3AED', // Violet
  '#E11D48', // Rose
  '#0891B2', // Cyan
  '#EA580C', // Orange
  '#4F46E5', // Indigo
  '#0D9488', // Teal
  '#DB2777', // Pink
  '#65A30D', // Lime
  '#9333EA', // Purple
  '#0284C7', // Sky Blue
  '#DC2626', // Crimson
  '#B45309', // Ochre
  '#4338CA', // Deep Indigo
  '#15803D', // Forest Green
  '#BE185D', // Magenta
  '#0F766E', // Deep Teal
  '#C2410C', // Burnt Orange
  '#6D28D9', // Deep Purple
  '#1D4ED8', // Cobalt
  '#A16207', // Bronze
  '#047857', // Pine
  '#9F1239', // Burgundy
  '#0369A1', // Ocean
  '#7E22CE', // Plum
  '#B91C1C', // Brick Red
  '#3F6212', // Olive
  '#1E40AF', // Navy
  '#86198F', // Fuchsia
  '#115E59', // Dark Cyan
  '#9A3412', // Terracotta
  '#3730A3', // Midnight
  '#166534', // Hunter Green
  '#831843', // Berry
];

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sNorm * Math.min(lNorm, 1 - lNorm);
  const f = (n: number) =>
    lNorm - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`.toUpperCase();
}

export function assignUniqueEmployeeColor(usedColors: Iterable<string>): string {
  const usedSet = new Set(Array.from(usedColors, (c) => c.trim().toLowerCase()));

  for (const hex of CURATED_EMPLOYEE_COLORS) {
    if (!usedSet.has(hex.toLowerCase())) {
      return hex;
    }
  }

  // Golden-angle fallback for 36+ employees
  let idx = usedSet.size + 1;
  while (idx < 10000) {
    const hue = (idx * 137.508) % 360;
    const candidate = hslToHex(hue, 72, 42);
    if (!usedSet.has(candidate.toLowerCase())) {
      return candidate;
    }
    idx++;
  }
  return '#334155';
}

export function hexToSoftBg(hex: string, alpha = 0.12): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(37, 99, 235, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
