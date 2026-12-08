"use client";

import { PanelLeft, PanelRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/custom/sidebar";
import { Breadcrumb } from "./breadcrumb";
import { NewActionButton } from "./new-action-button";

export function Header() {
  const { toggleLeft, toggleRight } = useSidebar();

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 px-4">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleLeft}
          aria-label="Toggle left sidebar"
        >
          <PanelLeft className="h-4 w-4" />
        </Button>
        <Breadcrumb />
      </div>
      <div className="flex items-center gap-2">
        <NewActionButton />
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleRight}
          aria-label="Toggle AI sidebar"
        >
          <PanelRight className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
