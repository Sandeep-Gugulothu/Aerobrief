export const NET_WORTH_MODE_COOKIE_NAME = "net_worth_mode";

export type NetWorthMode = "gross" | "after_capital_gains";

export function parseNetWorthMode(val?: string | null): NetWorthMode {
  return val === "after_capital_gains" ? "after_capital_gains" : "gross";
}
