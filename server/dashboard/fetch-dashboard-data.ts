import { fetchProfile } from "@/server/profile/actions";

export async function fetchDashboardData() {
  const { profile, email } = await fetchProfile();
  return {
    profile,
    email,
    emailPreferences: {
      user_id: "sandeep-1",
      weekly_recap_enabled: false,
      marketing_emails_enabled: false,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    },
    financialProfile: null,
    netWorth: 745000,
    hasActivePositions: true,
    stalePositions: [],
    marketDataStatuses: [],
  };
}
