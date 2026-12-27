export const RAIL = {
  bg: "#14161B",
  hover: "rgba(255,255,255,0.07)",
  text: "rgba(255,255,255,0.72)",
};

export const LIGHT_TOKENS = {
  canvas: "#F5F6F8",
  surface: "#FFFFFF",
  ink: "#15171C",
  slate: "#5B616E",
  hairline: "#E4E6EB",
  brand: "#4B4FE0",
  brandHover: "#3D40C9",
  brandSoft: "#EEEEFC",
};

export const DARK_TOKENS = {
  canvas: "#0F1013",
  surface: "#1A1B20",
  ink: "#F2F3F5",
  slate: "#9599A3",
  hairline: "#2B2D33",
  brand: "#6366F1",
  brandHover: "#7678F5",
  brandSoft: "rgba(99,102,241,0.18)",
};

export type ThemeTokens = typeof LIGHT_TOKENS;

export const FONT_UI = "'IBM Plex Sans','Inter',system-ui,sans-serif";
export const FONT_MONO = "'IBM Plex Mono','SFMono-Regular',monospace";

const PRESENCE_COLORS = ["#F2664B", "#E0982E", "#1CA890", "#D6488F", "#4B4FE0"];

function hashId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash << 5) - hash + id.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function presenceColorFor(id: string): string {
  return PRESENCE_COLORS[hashId(id) % PRESENCE_COLORS.length];
}

export function formatRelativeTime(isoDate?: string): string {
  if (!isoDate) return "Recently";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Recently";

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return "Edited just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `Edited ${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `Edited ${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Edited yesterday";
  if (diffDays < 7) return `Edited ${diffDays}d ago`;
  return `Edited ${date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
}

export function extractApiError(err: unknown, fallback: string): string {
  if (typeof err === "object" && err !== null && "response" in err) {
    const response = (err as { response?: { status?: number; data?: unknown } }).response;
    const data = response?.data;
    if (typeof data === "string" && data.trim()) return data;
    if (typeof data === "object" && data !== null) {
      const record = data as { message?: string; title?: string; error?: string };
      if (record.message) return record.message;
      if (record.error) return record.error;
      if (record.title) return record.title;
    }
  }
  return fallback;
}
