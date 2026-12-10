"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function DashboardContentFrame({ children }: { children: ReactNode }) {
  const isRelateGraph = usePathname() === "/dashboard/relate-graph";

  return (
    <div className={cn(
      "@container/dashboard mx-auto flex w-full flex-1 flex-col",
      isRelateGraph ? "min-h-0 max-w-none p-0" : "max-w-7xl p-4 pt-2",
    )}>
      {children}
    </div>
  );
}
