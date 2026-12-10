import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { SidebarInset, SidebarProvider } from "@/components/ui/custom/sidebar";
import { AIChatProvider } from "@/components/dashboard/ai-chat/provider";
import { LeftSidebar } from "@/components/dashboard/layout/left-sidebar";
import { RightSidebar } from "@/components/dashboard/layout/right-sidebar";
import { Header } from "@/components/dashboard/layout/header";
import { DashboardActivityTracker } from "@/components/dashboard/layout/activity-tracker";
import { TimeZoneAutoSync } from "@/components/dashboard/layout/time-zone-sync";

import { DashboardDataProvider } from "@/components/dashboard/providers/dashboard-data-provider";
import { DashboardDialogsProvider } from "@/components/dashboard/providers/dashboard-dialogs-provider";
import { DashboardContentFrame } from "@/components/dashboard/layout/dashboard-content-frame";
import { PrivacyModeProvider } from "@/components/dashboard/providers/privacy-mode-provider";
import { NetWorthModeProvider } from "@/components/dashboard/net-worth-mode/net-worth-mode-provider";

import { fetchDashboardData } from "@/server/dashboard/fetch-dashboard-data";
import { fetchProfile } from "@/server/profile/actions";
import { TIME_ZONE_MODES } from "@/lib/date/time-zone";
import { getRelateConnection } from "@/src/relate/client";
import { getUserFinancialProfile } from "@/src/relate/repository";
import { DEFAULT_USER_ID } from "@/src/memory/service";
import {
  NET_WORTH_MODE_COOKIE_NAME,
  parseNetWorthMode,
} from "@/server/analysis/net-worth/types";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const currentUserId = DEFAULT_USER_ID;

  // Left sidebar state
  const leftSidebarCookie =
    cookieStore.get("sidebar_left_state")?.value ?? "true";
  const defaultOpenLeft = leftSidebarCookie !== "false";

  // Right sidebar state
  const rightSidebarCookie =
    cookieStore.get("sidebar_right_state")?.value ?? "true";
  const defaultOpenRight = rightSidebarCookie !== "false";
  const netWorthMode = parseNetWorthMode(
    cookieStore.get(NET_WORTH_MODE_COOKIE_NAME)?.value,
  );

  // Gate before the heavy fetch. fetchProfile() is cache()-wrapped and
  // fetchDashboardData() calls it internally, so this costs no extra query; it
  // just avoids computing net worth and market-data statuses for someone about
  // to be redirected. Safe inside "use cache: private": redirect() throws to
  // interrupt rendering, and only a successful render is ever cached, so no
  // stale "still onboarding" payload can exist. This layout already throws
  // redirects this way, from getCurrentUser() when the session is missing.
  // ponytail: if this ever bounces users back and forth, the fix is a
  // short-lived cookie set by completeOnboarding() and read here, which works
  // because cookies are part of the private cache key.
  const { profile: gateProfile } = await fetchProfile();
  if (!gateProfile.onboarding_completed_at) redirect("/onboarding");

  const conn = getRelateConnection();
  const userRow = conn.query(
    `MATCH (u:User {user_id: $userId}) RETURN u.name AS name LIMIT 1`,
    { userId: currentUserId },
  ).rows[0];
  const username = String(userRow?.name ?? "there");
  const financialProfile = getUserFinancialProfile(conn, currentUserId);
  const latest = conn.query(
      `MATCH (s:PortfolioSnapshot {user_id: $userId})
       WITH s ORDER BY s.snapshot_date DESC LIMIT 1
       OPTIONAL MATCH (:Asset)-[obs:OBSERVED_IN]->(s)
       RETURN sum(obs.value_minor) AS total_value_minor
       `,
      { userId: currentUserId },
    ).rows[0];
  const relateNetWorth = Number(latest?.total_value_minor ?? 0) / 100;

  const dashboardData = {
    profile: {
      user_id: currentUserId,
      username,
      display_currency: "INR",
      time_zone: "Asia/Kolkata",
      time_zone_mode: TIME_ZONE_MODES.MANUAL,
      data_sharing_consent: true,
      onboarding_completed_at: "2026-12-01T00:00:00Z",
      last_app_activity_at: null,
    },
    email: "sandeep@aerobrief.dev",
    emailPreferences: {
      weekly_recap: false,
      marketing_emails: false,
    },
    financialProfile,
    netWorth: relateNetWorth,
    hasActivePositions: relateNetWorth > 0,
    stalePositions: [],
  } as unknown as Awaited<ReturnType<typeof fetchDashboardData>>;
  const { profile } = dashboardData;

  return (
    <DashboardDataProvider value={dashboardData}>
      <SidebarProvider
        defaultOpen={defaultOpenLeft}
        defaultOpenRight={defaultOpenRight}
        resizable={{ right: true }}
        defaultLeftWidth="max(16rem, 12vw)"
        defaultRightWidth="clamp(20rem, 20vw, 24vw)"
        minRightWidth="20rem"
        maxRightWidth="24vw"
      >
        <AIChatProvider>
          <NetWorthModeProvider defaultMode={netWorthMode}>
            <PrivacyModeProvider>
              <DashboardDialogsProvider>
                {/* Left sidebar */}
                <LeftSidebar />

                {/* Main content */}
                <SidebarInset className="min-w-0">
                  <Header />
                  <DashboardContentFrame>
                    <DashboardActivityTracker
                      userId={profile.user_id}
                      lastAppActivityAt={profile.last_app_activity_at}
                    />
                    {profile.time_zone_mode === TIME_ZONE_MODES.AUTO && (
                      <TimeZoneAutoSync currentTimeZone={profile.time_zone} />
                    )}
                    {children}
                  </DashboardContentFrame>
                </SidebarInset>

                {/* Right sidebar */}
                <RightSidebar />
              </DashboardDialogsProvider>
            </PrivacyModeProvider>
          </NetWorthModeProvider>
        </AIChatProvider>
      </SidebarProvider>
    </DashboardDataProvider>
  );
}
