export interface PerformanceEligibilityData {
  isEligible: boolean;
  message?: string;
}

export interface PerformanceHistoryPoint {
  date: string;
  value: number;
}

export interface PerformanceRangeData {
  isAvailable: boolean;
  history: PerformanceHistoryPoint[];
  summary: {
    totalReturnPct: number;
    cumulativeReturnPct: number;
  };
  includesEstimatedFlows: boolean;
  message?: string;
}

export async function fetchPerformanceEligibility(): Promise<PerformanceEligibilityData> {
  return { isEligible: true };
}
