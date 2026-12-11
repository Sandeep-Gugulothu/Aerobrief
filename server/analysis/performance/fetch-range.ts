import type { PerformanceRangeData } from "./types";

export async function fetchPortfolioPerformanceRange(
  _args?: unknown
): Promise<PerformanceRangeData> {
  void _args;
  return {
    isAvailable: true,
    history: [
      { date: "2026-09-12", value: 0 },
      { date: "2026-10-02", value: 10.9 },
      { date: "2026-10-21", value: 17.3 },
      { date: "2026-11-09", value: 28.2 },
      { date: "2026-12-07", value: 35.45 },
    ],
    summary: {
      totalReturnPct: 35.45,
      cumulativeReturnPct: 35.45,
    },
    includesEstimatedFlows: false,
  };
}
