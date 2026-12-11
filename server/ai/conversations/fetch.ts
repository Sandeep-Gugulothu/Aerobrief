export interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export interface ConversationsResult {
  conversations: ConversationSummary[];
  totalCount: number;
  isAtCap: boolean;
  maxConversations: number;
}

export async function fetchConversations(): Promise<ConversationsResult> {
  return {
    conversations: [],
    totalCount: 0,
    isAtCap: false,
    maxConversations: 50,
  };
}
