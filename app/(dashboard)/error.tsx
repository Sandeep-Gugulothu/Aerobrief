"use client";

export default function DashboardError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex min-h-80 max-w-2xl flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-xl font-semibold">Relate database is not connected</h1>
      <p className="text-muted-foreground">
        AeroBrief could not read the portfolio graph from Relate. Connect the Relate store and try again.
      </p>
      <button className="rounded-md border px-4 py-2 text-sm" onClick={retry}>
        Retry
      </button>
    </main>
  );
}
