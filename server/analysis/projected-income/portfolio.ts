import type { ProjectedIncomeData } from "@/types/global.types";

export type { ProjectedIncomeData };

export interface ProjectedIncomeResult {
  success: boolean;
  data: ProjectedIncomeData[];
  message?: string;
}

export interface ProjectedIncomeStackedSeries {
  key: string;
  name: string;
  label: string;
}

export interface ProjectedIncomeStackedMonth {
  date: string;
  total: number;
  values: Record<string, number>;
}

export interface ProjectedIncomeStackedResult {
  success: boolean;
  data: ProjectedIncomeStackedMonth[];
  series: ProjectedIncomeStackedSeries[];
  message?: string;
}

export async function calculateProjectedIncome(): Promise<ProjectedIncomeResult> {
  return { success: true, data: [] };
}

export async function calculateProjectedIncomeByAsset(): Promise<ProjectedIncomeStackedResult> {
  return { success: true, data: [], series: [] };
}
