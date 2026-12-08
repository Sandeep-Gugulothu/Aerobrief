"use client";

import { User } from "lucide-react";
import { useDashboardData } from "@/components/dashboard/providers/dashboard-data-provider";

export function UserMenu({
  children,
}: {
  children?: React.ReactNode;
  menuSide?: string;
  menuAlign?: string;
}) {
  const { profile } = useDashboardData();

  if (children) return <>{children}</>;

  return (
    <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-xs font-semibold">
        {profile.username.slice(0, 1).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium leading-none">
          {profile.username}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          AeroBrief · Relate
        </p>
      </div>
      <User className="h-3.5 w-3.5 text-muted-foreground" />
    </div>
  );
}
