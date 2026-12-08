export type Mode = "educational" | "advisory" | "unhinged";

export const DEFAULT_MODE: Mode = "advisory";

export const MODES: Record<Mode, { label: string; description: string }> = {
  educational: { label: "Educational", description: "Explain concepts & reasoning" },
  advisory: { label: "Advisory", description: "Suggest plans & trade-offs" },
  unhinged: { label: "Unhinged", description: "Challenge assumptions" },
};
