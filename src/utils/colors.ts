// 36 distinct vibrant jewel/neon colors + Golden-Angle HSL fallback
// Ensures NO two employees (active or old) share the same color label.

export const CURATED_EMPLOYEE_COLORS: readonly string[] = [
  '#34D399', // Neon Emerald
  '#38BDF8', // Electric Sky
  '#FBBF24', // Neon Gold
  '#C084FC', // Neon Violet
  '#FB7185', // Neon Rose
  '#22D3EE', // Electric Cyan
  '#FB923C', // Neon Amber Orange
  '#818CF8', // Luminous Indigo
  '#2DD4BF', // Neon Teal
  '#F472B6', // Neon Pink
  '#A3E635', // Neon Lime
  '#E879F9', // Electric Fuchsia
  '#60A5FA', // Cobalt Neon
  '#F87171', // Coral Neon
  '#FCD34D', // Sun Gold
  '#A78BFA', // Soft Lavender
  '#4ADE80', // Mint Neon
  '#F9A8D4', // Magenta Glow
  '#5EEAD4', // Aqua Mint
  '#FDBA74', // Peach Glow
  '#C4B5FD', // Iris Glow
  '#93C5FD', // Ice Blue
  '#FDE047', // Canary Neon
  '#6EE7B7', // Seafoam
  '#FDA4AF', // Blossom
  '#7DD3FC', // Glacier
  '#D8B4FE', // Orchid
  '#FCA5A5', // Flamingo
  '#BEF264', // Chartreuse
  '#A5B4FC', // Periwinkle
  '#F0ABFC', // Violet Pink
  '#67E8F9', // Cyan Ice
  '#FDE68A', // Champagne Gold
  '#86EFAC', // Spring Mint
  '#FED7AA', // Apricot
  '#E9D5FF', // Lilac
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

  // Golden-angle fallback for 36+ employees (luminous lightness for dark glass)
  let idx = usedSet.size + 1;
  while (idx < 10000) {
    const hue = (idx * 137.508) % 360;
    const candidate = hslToHex(hue, 82, 68);
    if (!usedSet.has(candidate.toLowerCase())) {
      return candidate;
    }
    idx++;
  }
  return '#7EF9FF';
}

export function hexToSoftBg(hex: string, alpha = 0.16): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(0, 245, 255, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Ensures any legacy dark hex color stored in Sheets/localStorage renders cleanly
 * with vibrant neon luminance on the dark obsidian glassmorphism surface.
 */
export function ensureNeonReadableHex(hex: string): string {
  const clean = (hex || '').replace('#', '');
  if (clean.length !== 6) return '#7EF9FF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Relative luminance check
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (lum >= 0.52) return `#${clean}`;
  // Lift towards bright pastel/neon tint preserving hue
  const lift = (c: number) => Math.min(255, Math.round(c + (255 - c) * 0.48));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(lift(r))}${toHex(lift(g))}${toHex(lift(b))}`.toUpperCase();
}
