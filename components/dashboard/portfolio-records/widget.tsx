import { ArrowLeftRight } from "lucide-react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";

export function PortfolioRecordsWidget() {
  return (
    <Link href="/dashboard/portfolio-records" className="block rounded-xl focus-visible:outline-2 focus-visible:outline-ring">
      <Card className="min-h-36 transition-colors hover:bg-accent/40">
        <CardContent className="flex min-h-36 flex-row items-center gap-4">
          <div className="bg-accent rounded-lg p-3">
            <ArrowLeftRight className="text-muted-foreground size-5" />
          </div>
          <div className="flex-1">
            <p className="font-medium">Portfolio Records</p>
            <p className="text-muted-foreground mt-1 text-sm">
              Explore how daily values, assets, and investment decisions connect.
            </p>
          </div>
          <span className="text-muted-foreground text-sm">Open graph →</span>
        </CardContent>
      </Card>
    </Link>
  );
}
