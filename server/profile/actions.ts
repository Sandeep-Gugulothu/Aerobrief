export interface ProfileData {
  user_id: string;
  username: string;
  avatar_url: string | null;
  display_currency: string;
  time_zone: string;
  time_zone_mode: string;
  data_sharing_consent: boolean;
  onboarding_completed_at: string | null;
  last_app_activity_at: string | null;
  created_at: string;
  updated_at: string;
}

export async function fetchProfile(): Promise<{
  profile: ProfileData;
  email: string;
}> {
  return {
    profile: {
      user_id: "sandeep-1",
      username: "Sandeep",
      avatar_url: null,
      display_currency: "INR",
      time_zone: "Asia/Kolkata",
      time_zone_mode: "manual",
      data_sharing_consent: true,
      onboarding_completed_at: "2026-12-01T00:00:00Z",
      last_app_activity_at: null,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    },
    email: "sandeep@aerobrief.dev",
  };
}

export async function updateProfile(_input?: unknown) {
  void _input;
  return { success: true, message: "" };
}

export async function updateAISettings(_input?: unknown) {
  void _input;
  return { success: true, message: "" };
}

export async function touchLastAppActivity(_userId?: string) {
  void _userId;
  return { success: true, lastAppActivityAt: new Date().toISOString() };
}

export async function syncProfileTimeZone(_tz?: string) {
  void _tz;
  return { success: true, changed: false };
}
