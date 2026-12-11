"use client";

import { User } from "lucide-react";
import { useState } from "react";
import { useDashboardData } from "@/components/dashboard/providers/dashboard-data-provider";
import { FinancialProfileDialog } from "@/components/dashboard/profile/financial-profile-dialog";
import { ThemeToggle } from "@/components/features/theme/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function UserMenu({
  children,
  menuSide,
  menuAlign,
}: {
  children?: React.ReactNode;
  menuSide?: "top" | "right" | "bottom" | "left";
  menuAlign?: "start" | "center" | "end";
}) {
  const { profile, financialProfile } = useDashboardData();
  const [financialProfileOpen, setFinancialProfileOpen] = useState(false);
  const trigger = children ?? (
    <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-xs font-semibold">
        {profile.username.slice(0, 1).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium leading-none">{profile.username}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">Aerovest · Relate</p>
      </div>
      <User className="h-3.5 w-3.5 text-muted-foreground" />
    </div>
  );

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
        <DropdownMenuContent side={menuSide} align={menuAlign} className="w-56">
          <DropdownMenuLabel>{profile.username}</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => setFinancialProfileOpen(true)}>
            Financial profile
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <ThemeToggle />
        </DropdownMenuContent>
      </DropdownMenu>
      <FinancialProfileDialog
        open={financialProfileOpen}
        onOpenChange={setFinancialProfileOpen}
        profile={financialProfile}
      />
    </>
  );
}
