/**
 * Built-in avatar illustrations. Shared by server and client code.
 * Artwork lives in src/components/avatar-art.tsx, keyed by these ids.
 */
export const AVATAR_PRESETS = [
  { id: "summit", label: "Summit" },
  { id: "north-star", label: "North Star" },
  { id: "compass", label: "Compass" },
  { id: "orbit", label: "Orbit" },
  { id: "bloom", label: "Bloom" },
  { id: "tide", label: "Tide" },
  { id: "prism", label: "Prism" },
  { id: "horizon", label: "Horizon" },
] as const;

export type AvatarPresetId = (typeof AVATAR_PRESETS)[number]["id"];

export const AVATAR_PRESET_IDS = AVATAR_PRESETS.map((p) => p.id) as [AvatarPresetId, ...AvatarPresetId[]];

export function isAvatarPreset(value: unknown): value is AvatarPresetId {
  return typeof value === "string" && AVATAR_PRESETS.some((p) => p.id === value);
}

/** Stable default for users who never picked one: same user, same avatar, everywhere. */
export function defaultPresetFor(seed: string): AvatarPresetId {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return AVATAR_PRESETS[(h >>> 0) % AVATAR_PRESETS.length]!.id;
}

export function resolvePreset(preset: string | null | undefined, seed: string): AvatarPresetId {
  return isAvatarPreset(preset) ? preset : defaultPresetFor(seed || "wayfind");
}

/** Uploaded photos live in this public bucket under `<user id>/`. */
export const AVATAR_BUCKET = "avatars";
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
