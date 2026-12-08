export interface AssetAllocationDatum {
  category_id: string;
  name: string;
  total_value: number;
}

export async function calculateAssetAllocation(): Promise<AssetAllocationDatum[]> {
  return [
    { category_id: "equity", name: "Equity", total_value: 540000 },
    { category_id: "debt", name: "Debt & Cash", total_value: 180000 },
    { category_id: "gold", name: "Gold", total_value: 25000 },
  ];
}
