import type { CivilDateKey } from "@/lib/date/date-utils";

export interface NetWorthHistoryData {
  date: string;
  dateKey: CivilDateKey;
  value: number;
}

