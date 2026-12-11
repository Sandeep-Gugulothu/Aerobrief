"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function NewActionButton() {
  return (
    <Button asChild size="sm">
      <Link href="/dashboard/ai-chat">
        <Plus className="mr-1 h-4 w-4" />
        New
      </Link>
    </Button>
  );
}
