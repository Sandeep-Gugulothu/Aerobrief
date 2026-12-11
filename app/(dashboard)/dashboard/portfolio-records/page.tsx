import { Suspense } from "react";
import { connection } from "next/server";

import { PortfolioGraph } from "@/components/dashboard/portfolio-records/portfolio-graph";
import { Skeleton } from "@/components/ui/custom/skeleton";
import { getGraphForUser } from "@/src/relate/repository";
import { getRelateConnection } from "@/src/relate/client";
import { getServerUserId } from "@/src/memory/server-user";

async function getPortfolioRecords(userId: string) {
  return getGraphForUser(getRelateConnection(), userId);
}

export default function PortfolioRecordsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[42rem]" />}>
      <PortfolioRecordsContent />
    </Suspense>
  );
}

async function PortfolioRecordsContent() {
  await connection();
  const graph = await getPortfolioRecords(await getServerUserId());

  return (
    <main className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Portfolio Records</h1>
        <p className="text-muted-foreground mt-1">Follow the decisions and moments behind your financial journey.</p>
      </div>
      <PortfolioGraph graph={graph} />
    </main>
  );
}
