export interface NewsItem {
  id: string;
  title: string;
  link: string;
  publisher: string;
  published_at: string;
  related_symbols: Array<{ ticker: string }>;
  related_symbol_ids: string[];
}

export interface NewsSearchResult {
  success: boolean;
  data: NewsItem[];
  message?: string;
}

export async function fetchPortfolioNews(): Promise<NewsSearchResult> {
  return { success: true, data: [] };
}
