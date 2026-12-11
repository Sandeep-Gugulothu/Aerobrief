import Link from "next/link";

import { Logo } from "@/components/ui/logos/logo";

export function Branding() {
  return (
    <div className="flex flex-col items-center gap-2">
      <Link href="/" aria-label="Aerovest - Go to homepage">
        <Logo height={24} />
      </Link>
      <p className="text-muted-foreground truncate text-center text-xs group-data-[state=collapsed]:hidden">
        {/* Copyright © {new Date().getFullYear()}. All rights reserved. */}
        v0.1.0-beta
      </p>
    </div>
  );
}
