"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type Snapshot = {
  snapshotId: string;
  date: string;
  total: number;
  currency: string;
  assets: Array<{
    assetId: string;
    symbol: string;
    name: string;
    type: string;
    value: number;
  }>;
};

type GraphNode = {
  id: string;
  label: string;
  type: string;
  properties: Record<string, unknown>;
};

type GraphEdge = { source: string; target: string; type: string; properties?: Record<string, unknown> };
type ViewMode = "story" | "value" | "decision" | "asset";

const views: Array<{ id: ViewMode; title: string }> = [
  { id: "story", title: "Journey" },
  { id: "value", title: "By value" },
  { id: "decision", title: "By decision" },
  { id: "asset", title: "By asset" },
];

const money = (value: number, code = "INR") =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: code,
    maximumFractionDigits: 0,
  }).format(value);

const typeColor: Record<string, string> = {
  User: "var(--chart-0)",
  PortfolioSnapshot: "var(--chart-0)",
  PortfolioEvent: "var(--chart-1)",
  Decision: "var(--chart-2)",
  Asset: "var(--chart-3)",
  Goal: "var(--chart-4)",
  Preference: "var(--chart-5)",
  Evidence: "var(--muted-foreground)",
};

const property = (node: GraphNode, key: string) => node.properties[key];

function shortText(value: unknown, limit: number) {
  const text = String(value ?? "");
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
}

function moneyFromNode(node: GraphNode) {
  const value = Number(property(node, "total_value") ?? 0);
  return money(value, String(property(node, "currency") ?? "INR"));
}

function fullNodeLabel(node: GraphNode) {
  switch (node.type) {
    case "User": return String(property(node, "name") ?? node.label);
    case "PortfolioSnapshot": return "Portfolio snapshot";
    case "PortfolioEvent": return String(property(node, "title") ?? node.label);
    case "Decision": return String(property(node, "description") ?? node.label);
    case "Asset": return String(property(node, "name") ?? node.label);
    case "Goal": return String(property(node, "title") ?? node.label);
    case "Preference": return `${String(property(node, "category") ?? "Preference").replaceAll("_", " ")}: ${String(property(node, "value") ?? "not specified").replaceAll("-", " ")}`;
    case "Evidence": return shortText(property(node, "content") ?? node.label, 100);
    default: return node.label;
  }
}

type JourneyMoment = GraphNode & { date: string; kind: string; detail: string };

function humanRelationship(type: string) {
  const labels: Record<string, string> = {
    INVOLVES_ASSET: "Asset involved",
    RELATES_TO_GOAL: "Goal this supports",
    REFLECTS_PREFERENCE: "Risk preference",
    RECORDS_DECISION: "Investment decision",
    TRACKED_IN: "Portfolio value then",
    SUPPORTED_BY: "Research behind it",
    FOLLOWED_BY: "Next step",
    MOTIVATED_BY: "Goal behind it",
    INFLUENCED_BY: "Preference considered",
    INVOLVES: "Investment made",
    OBSERVED_IN: "Held in portfolio",
    REVISES: "Updated decision",
  };
  return labels[type] ?? type.replaceAll("_", " ").toLowerCase();
}

function momentCategory(moment: JourneyMoment) {
  if (moment.type === "Decision") return "Investment";
  const labels: Record<string, string> = {
    starting_point: "Starting point",
    preference: "Risk preference",
    goal: "Goal set",
    sale_review: "Sale review",
  };
  return labels[moment.kind] ?? moment.kind.replaceAll("_", " ");
}

function readableNodeType(node: GraphNode) {
  if (node.type === "Decision") return "Investment action";
  if (node.type === "PortfolioEvent") return momentCategory({
    ...node,
    date: String(property(node, "event_date") ?? ""),
    kind: String(property(node, "event_type") ?? "moment"),
    detail: String(property(node, "description") ?? ""),
  });
  if (node.type === "PortfolioSnapshot") return "Portfolio value";
  if (node.type === "Preference") return property(node, "category") === "risk_tolerance" ? "Risk preference" : "Investment horizon";
  return node.type;
}

function goalNodeSummary(node: GraphNode) {
  if (node.type === "Decision") {
    const amount = Number(property(node, "amount_minor") ?? 0) / 100;
    const currency = String(property(node, "currency") ?? "INR");
    return [property(node, "decision_date"), amount ? money(amount, currency) : "", property(node, "reasoning")].filter(Boolean).join(" · ");
  }
  if (node.type === "PortfolioEvent") return [property(node, "event_date"), property(node, "description")].filter(Boolean).join(" · ");
  if (node.type === "Asset") return [property(node, "asset_type"), property(node, "description")].filter(Boolean).join(" · ");
  if (node.type === "Preference") return [property(node, "value"), property(node, "description")].filter(Boolean).join(" · ");
  if (node.type === "Evidence") return [property(node, "evidence_type"), property(node, "content")].filter(Boolean).join(" · ");
  if (node.type === "PortfolioSnapshot") return [property(node, "snapshot_date"), moneyFromNode(node)].filter(Boolean).join(" · ");
  return node.type;
}

function GoalConnections({
  goalId,
  graph,
  onClose,
}: {
  goalId: string;
  graph: { nodes: GraphNode[]; edges: GraphEdge[] };
  onClose: () => void;
}) {
  const nodesById = new Map(graph.nodes.map((node) => [node.id, node]));
  const goal = nodesById.get(goalId);
  if (!goal) return null;

  const direct = graph.edges.filter((edge) =>
    (edge.source === goalId || edge.target === goalId) &&
    nodesById.get(edge.source === goalId ? edge.target : edge.source)?.type !== "User",
  ).filter((edge) => {
    const node = nodesById.get(edge.source === goalId ? edge.target : edge.source);
    return !(node?.type === "PortfolioEvent" && ["investment", "tracking"].includes(String(property(node, "event_type"))));
  });
  const directNodeIds = new Set(direct.map((edge) => edge.source === goalId ? edge.target : edge.source));
  const contextEdges = graph.edges.filter((edge) => {
    if (edge.type === "FOLLOWED_BY") return false;
    const ownerId = directNodeIds.has(edge.source) ? edge.source : directNodeIds.has(edge.target) ? edge.target : null;
    if (!ownerId || edge.source === goalId || edge.target === goalId) return false;
    const owner = nodesById.get(ownerId);
    if (owner?.type === "PortfolioEvent" && ["investment", "tracking"].includes(String(property(owner, "event_type")))) return false;
    return owner?.type === "Decision" || owner?.type === "PortfolioEvent";
  });
  const directRows = direct.map((edge) => ({ edge, node: nodesById.get(edge.source === goalId ? edge.target : edge.source) })).filter((row): row is { edge: GraphEdge; node: GraphNode } => Boolean(row.node));
  const contextRows = contextEdges.map((edge) => ({ edge, node: nodesById.get(directNodeIds.has(edge.source) ? edge.target : edge.source) })).filter((row): row is { edge: GraphEdge; node: GraphNode } => Boolean(row.node && row.node.id !== goalId));
  const uniqueContext = contextRows.filter((row, index, rows) => rows.findIndex((other) => other.edge.type === row.edge.type && other.node.id === row.node.id) === index);

  const renderRows = (rows: Array<{ edge: GraphEdge; node: GraphNode }>) => rows.length ? (
    <div className="grid gap-2 sm:grid-cols-2">
      {rows.map(({ edge, node }, index) => (
        <article key={`${edge.type}-${node.id}-${index}`} className="rounded-lg border bg-background p-3">
          <div className="text-xs font-medium text-muted-foreground">{humanRelationship(edge.type)}</div>
          <div className="mt-1 text-sm font-semibold">{fullNodeLabel(node)}</div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{goalNodeSummary(node)}</p>
        </article>
      ))}
    </div>
  ) : <p className="text-sm text-muted-foreground">Nothing is connected here yet.</p>;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">{fullNodeLabel(goal)}</CardTitle>
            <CardDescription>{String(property(goal, "description") ?? "")}</CardDescription>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full border px-2.5 py-1">Status: {String(property(goal, "status") ?? "unknown")}</span>
              <span className="rounded-full border px-2.5 py-1">Target: {property(goal, "target_amount") ? money(Number(property(goal, "target_amount"))) : "Not set"}</span>
              <span className="rounded-full border px-2.5 py-1">By: {String(property(goal, "target_date") || "Not set")}</span>
            </div>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>Back to moment</Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Directly connected</h3>
          {renderRows(directRows)}
        </section>
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Connected through those decisions and moments</h3>
          {renderRows(uniqueContext)}
        </section>
      </CardContent>
    </Card>
  );
}

function PreferenceConnections({
  preferenceId,
  graph,
  onClose,
}: {
  preferenceId: string;
  graph: { nodes: GraphNode[]; edges: GraphEdge[] };
  onClose: () => void;
}) {
  const nodesById = new Map(graph.nodes.map((node) => [node.id, node]));
  const selectedPreference = nodesById.get(preferenceId);
  if (!selectedPreference) return null;
  const isRiskPreference = property(selectedPreference, "category") === "risk_tolerance";
  const preferences = graph.nodes.filter((node) =>
    node.type === "Preference" && (isRiskPreference
      ? property(node, "category") === "risk_tolerance"
      : node.id === preferenceId),
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">{isRiskPreference ? "Your risk preferences" : "Your investment preferences"}</CardTitle>
            <CardDescription className="mt-1">Each preference is shown with the goals it applies to and the actions it has influenced.</CardDescription>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>Back to moment</Button>
        </div>
      </CardHeader>
      <CardContent className="grid gap-3 lg:grid-cols-2">
        {preferences.map((preference) => {
          const appliesTo = graph.edges.filter((edge) => edge.source === preference.id && edge.type === "APPLIES_TO")
            .map((edge) => nodesById.get(edge.target)).filter((node): node is GraphNode => Boolean(node));
          const actions = graph.edges.filter((edge) => edge.target === preference.id && edge.type === "INFLUENCED_BY")
            .map((edge) => nodesById.get(edge.source)).filter((node): node is GraphNode => Boolean(node && node.type === "Decision"))
            .sort((a, b) => String(property(a, "decision_date") ?? "").localeCompare(String(property(b, "decision_date") ?? "")));
          const categoryValue = String(property(preference, "category") ?? "Preference");
          const categoryName = ({ risk_tolerance: "Risk preference", investment_horizon: "Investment horizon" } as Record<string, string>)[categoryValue] ?? categoryValue.replaceAll("_", " ");
          const value = String(property(preference, "value") ?? "Not specified").replaceAll("-", " ");
          return <article key={preference.id} className="rounded-xl border bg-background p-4">
            <div className="text-xs uppercase tracking-wide text-primary">{categoryName}</div>
            <h3 className="mt-1 text-base font-semibold capitalize">{value}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{String(property(preference, "description") ?? "")}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {appliesTo.map((goal) => <span key={goal.id} className="rounded-full border bg-muted/30 px-2.5 py-1 text-xs">For: {fullNodeLabel(goal)}</span>)}
              {!appliesTo.length ? <span className="text-xs text-muted-foreground">No goal scope recorded</span> : null}
            </div>
            <div className="mt-4 flex flex-col gap-2">
              <h4 className="text-sm font-medium">Actions linked to this preference</h4>
              {actions.length ? actions.map((decision) => {
                const linkedAssets = graph.edges.filter((edge) => edge.source === decision.id && edge.type === "INVOLVES")
                  .map((edge) => nodesById.get(edge.target)).filter((node): node is GraphNode => Boolean(node));
                const linkedGoals = graph.edges.filter((edge) => edge.source === decision.id && edge.type === "MOTIVATED_BY")
                  .map((edge) => nodesById.get(edge.target)).filter((node): node is GraphNode => Boolean(node));
                const evidence = graph.edges.filter((edge) => edge.source === decision.id && edge.type === "SUPPORTED_BY")
                  .map((edge) => nodesById.get(edge.target)).filter((node): node is GraphNode => Boolean(node));
                return <div key={decision.id} className="rounded-lg border p-3">
                  <div className="text-xs text-muted-foreground">{String(property(decision, "decision_date") ?? "")}</div>
                  <div className="mt-1 text-sm font-medium">{fullNodeLabel(decision)}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                    {linkedAssets.map((asset) => <span key={asset.id} className="rounded-full bg-muted/50 px-2 py-1">Asset: {fullNodeLabel(asset)}</span>)}
                    {linkedGoals.map((goal) => <span key={goal.id} className="rounded-full bg-muted/50 px-2 py-1">Goal: {fullNodeLabel(goal)}</span>)}
                  </div>
                  {evidence.map((item) => <p key={item.id} className="mt-2 text-xs text-muted-foreground">Supported by: {fullNodeLabel(item)}</p>)}
                </div>;
              }) : <p className="text-xs text-muted-foreground">No action has been linked to this preference yet.</p>}
            </div>
          </article>;
        })}
      </CardContent>
    </Card>
  );
}

function JourneyTimeline({
  graph,
  snapshots,
  moments,
  selectedId,
  onSelect,
  saleReviewed,
  onReviewSale,
}: {
  graph: { nodes: GraphNode[]; edges: GraphEdge[] };
  snapshots: Snapshot[];
  moments: JourneyMoment[];
  selectedId: string;
  onSelect: (moment: JourneyMoment) => void;
  saleReviewed: boolean;
  onReviewSale: () => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [selectedPreferenceId, setSelectedPreferenceId] = useState<string | null>(null);
  const nodesById = useMemo(() => new Map(graph.nodes.map((node) => [node.id, node])), [graph.nodes]);
  const active = moments.find((moment) => moment.id === selectedId) ?? moments.at(-1);
  const connections = active
    ? graph.edges
        .filter((edge) => (edge.source === active.id || edge.target === active.id) && edge.type !== "FOLLOWED_BY")
        .map((edge) => ({ edge, node: nodesById.get(edge.source === active.id ? edge.target : edge.source) }))
        .filter((item): item is { edge: GraphEdge; node: GraphNode } => item.node !== undefined && ["Asset", "Goal", "Preference", "Evidence", "PortfolioSnapshot"].includes(item.node.type))
    : [];
  const assets = connections.filter(({ node }) => node.type === "Asset");
  const goals = connections.filter(({ node }) => node.type === "Goal");
  const preferences = connections.filter(({ node }) => node.type === "Preference");
  const evidence = connections.filter(({ node }) => node.type === "Evidence");
  const valueOnDate = active ? snapshots.find((snapshot) => snapshot.date === active.date) : undefined;
  const isSaleReview = active?.type === "PortfolioEvent" && active.kind === "sale_review";
  const actionStatus = active?.type === "Decision"
    ? property(active, "confirmation_status") === "confirmed" ? "Action taken" : "Decision recorded"
    : isSaleReview ? "Under consideration · no sale completed"
      : active?.kind === "preference" ? "Preference chosen"
        : active?.kind === "goal" ? "Goal created"
          : active?.kind === "starting_point" ? "Starting position" : "Milestone";

  useEffect(() => {
    const scroller = scrollerRef.current;
    const activeElement = activeRef.current;
    if (!scroller || !activeElement) return;
    const frame = requestAnimationFrame(() => {
      const viewport = scroller.getBoundingClientRect();
      const item = activeElement.getBoundingClientRect();
      scroller.scrollTo({ left: scroller.scrollLeft + item.left - viewport.left - (viewport.width - item.width) / 2, behavior: "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [active?.id]);

  return (
    <div className="flex flex-col gap-4 font-sans">
      <p className="text-sm text-muted-foreground">One point per action or meaningful change. Select one to see why it happened and what it connects to.</p>
      <div ref={scrollerRef} className="relative overflow-x-auto rounded-xl border bg-muted/10 py-5">
        <div aria-hidden="true" className="pointer-events-none absolute top-[54px] left-0 right-0 h-px bg-border" />
        <div className="relative flex w-max min-w-full items-start gap-3 px-[max(1.5rem,calc((100%-15rem)/2))]">
          {moments.map((moment, index) => {
            const isActive = moment.id === active?.id;
            return (
              <button
                key={moment.id}
                ref={isActive ? activeRef : undefined}
                type="button"
                onClick={() => onSelect(moment)}
                className={`relative flex w-56 shrink-0 flex-col items-center text-center ${isActive ? "text-foreground" : "text-muted-foreground"}`}
                aria-pressed={isActive}
              >
                <span title={momentCategory(moment)} className={`z-10 flex size-12 items-center justify-center rounded-full border-2 bg-background text-sm font-semibold shadow-sm transition ${isActive ? "ring-4 ring-primary/15" : "hover:border-primary"}`} style={{ borderColor: typeColor[moment.type] }}>{index + 1}</span>
                <span className="mt-3 text-[11px] font-medium tabular-nums">{moment.date}</span>
                <span className="mt-1 line-clamp-2 max-w-52 text-sm font-semibold">{fullNodeLabel(moment)}</span>
                <span className="mt-1 text-[10px] uppercase tracking-wide" style={{ color: typeColor[moment.type] }}>{momentCategory(moment)}</span>
                {index < moments.length - 1 ? <span className="sr-only"> followed by </span> : null}
              </button>
            );
          })}
        </div>
      </div>

      {active ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">{fullNodeLabel(active)}</CardTitle>
            <CardDescription>{momentCategory(active)} · {active.date} · {actionStatus}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Why</h3>
              <p className="mt-1 text-sm leading-relaxed">{active.detail || String(property(active, "reasoning") ?? "")}</p>
            </div>
            {(assets.length || goals.length || preferences.length) ? (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">What this connects to</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {assets.map(({ node }) => <span key={node.id} className="rounded-full border bg-muted/40 px-3 py-1.5 text-sm">Asset · {fullNodeLabel(node)}</span>)}
                  {goals.map(({ node }) => <button key={node.id} type="button" onClick={() => { setSelectedPreferenceId(null); setSelectedGoalId(node.id); }} className="rounded-full border bg-muted/40 px-3 py-1.5 text-left text-sm hover:border-primary">Goal · {fullNodeLabel(node)} <span aria-hidden="true">↗</span></button>)}
                  {preferences.map(({ node }) => <button key={node.id} type="button" onClick={() => { setSelectedGoalId(null); setSelectedPreferenceId(node.id); }} className="rounded-full border bg-muted/40 px-3 py-1.5 text-left text-sm hover:border-primary">Preference · {fullNodeLabel(node)} <span aria-hidden="true">↗</span></button>)}
                </div>
              </div>
            ) : null}
            {valueOnDate ? <div className="rounded-lg bg-muted/30 px-3 py-2 text-sm"><span className="text-muted-foreground">Portfolio value that day</span><span className="ml-2 font-semibold tabular-nums">{money(valueOnDate.total, valueOnDate.currency)}</span></div> : null}
            {evidence.length ? <details className="rounded-lg border px-3 py-2">
              <summary className="cursor-pointer text-sm font-medium">Supporting research or notes ({evidence.length})</summary>
              <div className="mt-2 flex flex-col gap-2">
                {evidence.map(({ node }) => <article key={node.id} className="rounded-md bg-muted/30 p-3">
                  <div className="text-sm font-medium">{String(property(node, "evidence_type") ?? "Supporting note").replaceAll("_", " ")}</div>
                  <p className="mt-1 text-sm text-muted-foreground">{String(property(node, "content") ?? "")}</p>
                </article>)}
              </div>
            </details> : null}
            {isSaleReview ? <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
                <div className="flex-1">
                  <p className="text-sm font-medium">This is a sale review. The property has not been sold.</p>
                  <p className="mt-1 text-sm text-muted-foreground">The property is linked to its rental-income purpose and the home goal. Review those connections before deciding.</p>
                  {saleReviewed ? <p className="mt-2 text-xs text-amber-600">Review acknowledged. The property remains in the portfolio.</p> : (
                    <AlertDialog>
                      <AlertDialogTrigger asChild><Button variant="outline" size="sm" className="mt-3">Review sale implications</Button></AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Review selling this property?</AlertDialogTitle>
                          <AlertDialogDescription>The rental property is connected to “Rental income &amp; family security.” Selling could affect that goal. This review will not record a completed sale.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Keep the property</AlertDialogCancel>
                          <AlertDialogAction onClick={onReviewSale}>Acknowledge review</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
              </div>
            </div> : null}
          </CardContent>
        </Card>
      ) : null}
      {selectedGoalId ? <GoalConnections goalId={selectedGoalId} graph={graph} onClose={() => setSelectedGoalId(null)} /> : null}
      {selectedPreferenceId ? <PreferenceConnections preferenceId={selectedPreferenceId} graph={graph} onClose={() => setSelectedPreferenceId(null)} /> : null}
    </div>
  );
}

function DailyTimeline({
  snapshots, graph, selected, onSelectDate, view, focusedEventId, activeAssetId,
}: {
  snapshots: Snapshot[];
  graph: { nodes: GraphNode[]; edges: GraphEdge[] };
  selected: Snapshot;
  onSelectDate: (date: string) => void;
  view: ViewMode;
  focusedEventId: string | null;
  activeAssetId: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const clickedDate = useRef<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [viewportWidth, setViewportWidth] = useState(900);
  const [focusedId, setFocusedId] = useState(selected.snapshotId);
  const nodesById = useMemo(() => new Map(graph.nodes.map((node) => [node.id, node])), [graph.nodes]);
  const snapshotsByDate = useMemo(() => new Map(graph.nodes
    .filter((node) => node.type === "PortfolioSnapshot")
    .map((node) => [String(property(node, "snapshot_date")), node])), [graph.nodes]);
  const eventsByDate = useMemo(() => {
    const result = new Map<string, GraphNode[]>();
    for (const node of graph.nodes.filter((item) => item.type === "PortfolioEvent" && ["starting_point", "preference", "goal", "sale_review"].includes(String(property(item, "event_type") ?? "")))) {
      const date = String(property(node, "event_date") ?? "");
      result.set(date, [...(result.get(date) ?? []), node]);
    }
    for (const node of graph.nodes.filter((item) => item.type === "Decision")) {
      const date = String(property(node, "decision_date") ?? "");
      result.set(date, [...(result.get(date) ?? []), node]);
    }
    return result;
  }, [graph.nodes]);
  const selectedIndex = snapshots.findIndex((item) => item.date === selected.date);
  const sidePadding = Math.max(40, viewportWidth / 2 - 65 * zoom);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setViewportWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = scroller.current;
    if (!element || selectedIndex < 0) return;
    const itemWidth = 130 * zoom;
    const padding = Math.max(40, element.clientWidth / 2 - 65 * zoom);
    element.scrollTo({ left: padding + selectedIndex * itemWidth, behavior: "smooth" });
  }, [selected.date, selectedIndex, zoom]);

  useEffect(() => {
    if (clickedDate.current === selected.date) {
      clickedDate.current = null;
      return;
    }
    setFocusedId(focusedEventId ?? snapshotsByDate.get(selected.date)?.id ?? selected.snapshotId);
  }, [selected.date, selected.snapshotId, snapshotsByDate, focusedEventId]);

  const effectiveFocusedId = view === "asset" && activeAssetId ? activeAssetId : focusedId;
  const focusedNode = nodesById.get(effectiveFocusedId) ?? snapshotsByDate.get(selected.date);
  const connected = focusedNode ? graph.edges.filter((edge) =>
    (edge.source === focusedNode.id || edge.target === focusedNode.id) && edge.type !== "FOLLOWED_BY" && edge.type !== "NEXT_DAY",
  ) : [];
  const focusedAsset = focusedNode?.type === "Asset"
    ? selected.assets.find((asset) => asset.assetId === focusedNode.id)
    : undefined;
  const selectedSnapshotIndex = snapshots.findIndex((snapshot) => snapshot.date === selected.date);
  const previousSnapshot = selectedSnapshotIndex > 0 ? snapshots[selectedSnapshotIndex - 1] : undefined;
  const previousAsset = focusedNode?.type === "Asset"
    ? previousSnapshot?.assets.find((asset) => asset.assetId === focusedNode.id)
    : undefined;
  const linkedGoals = focusedNode?.type === "Asset"
    ? graph.edges
        .filter((edge) => edge.source === focusedNode.id || edge.target === focusedNode.id)
        .flatMap((edge) => {
          const connectedId = edge.source === focusedNode.id ? edge.target : edge.source;
          const linkedNode = nodesById.get(connectedId);
          if (!linkedNode) return [];
          const nextHops = graph.edges
            .filter((nextEdge) => nextEdge.source === linkedNode.id || nextEdge.target === linkedNode.id)
            .map((nextEdge) => nodesById.get(nextEdge.source === linkedNode.id ? nextEdge.target : nextEdge.source))
            .filter((node): node is GraphNode => node?.type === "Goal");
          return nextHops;
        })
        .filter((goal, index, goals) => goals.findIndex((item) => item.id === goal.id) === index)
    : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-muted-foreground">{snapshots.length} daily Relate snapshots · scroll through the dates</div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Zoom</span>
          <button type="button" aria-label="Zoom out" onClick={() => setZoom((value) => Math.max(0.65, +(value - 0.15).toFixed(2)))} className="size-8 rounded-md border text-lg">−</button>
          <input aria-label="Timeline zoom" type="range" min="0.65" max="1.75" step="0.05" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} className="w-24 accent-primary" />
          <button type="button" aria-label="Zoom in" onClick={() => setZoom((value) => Math.min(1.75, +(value + 0.15).toFixed(2)))} className="size-8 rounded-md border text-lg">+</button>
        </div>
      </div>
      <div ref={scroller} className="relative overflow-x-auto rounded-xl border bg-muted/20 py-5" style={{ scrollbarGutter: "stable" }}>
        <div className="pointer-events-none absolute left-0 right-0 top-[51px] h-px bg-border" />
        <div className="relative flex items-start" style={{ width: `${snapshots.length * 130 * zoom + sidePadding * 2}px` }}>
          <div aria-hidden="true" className="shrink-0" style={{ width: `${sidePadding}px` }} />
          {snapshots.map((snapshot) => {
            const snapshotNode = snapshotsByDate.get(snapshot.date);
            const moments = eventsByDate.get(snapshot.date) ?? [];
            const isSelected = snapshot.date === selected.date;
            return (
              <div key={snapshot.snapshotId} className="flex shrink-0 flex-col items-center px-2" style={{ width: `${130 * zoom}px` }}>
                <button type="button" onClick={() => { clickedDate.current = snapshot.date; onSelectDate(snapshot.date); setFocusedId(snapshotNode?.id ?? snapshot.snapshotId); }} className={`relative z-10 flex size-16 flex-col items-center justify-center rounded-full border bg-background text-center transition ${isSelected ? "border-primary ring-4 ring-primary/10" : "border-border hover:border-primary"}`} title={`Portfolio snapshot ${snapshot.date}`}>
                  <span className="text-[10px] text-muted-foreground">{new Date(`${snapshot.date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                  <span className="mt-0.5 max-w-full px-1 text-[10px] font-semibold tabular-nums">{money(snapshot.total, snapshot.currency)}</span>
                </button>
                <button type="button" onClick={() => { clickedDate.current = snapshot.date; onSelectDate(snapshot.date); setFocusedId(snapshotNode?.id ?? snapshot.snapshotId); }} className={`mt-2 text-xs ${isSelected ? "font-semibold text-primary" : "text-muted-foreground hover:text-foreground"}`}>{snapshot.date}</button>
                <div className="mt-4 flex w-full flex-col gap-2">
                  {(view === "value" ? [] : moments.filter((node) => view !== "decision" || node.type === "Decision")).map((node) => (
                    <button key={node.id} type="button" onClick={() => { clickedDate.current = snapshot.date; onSelectDate(snapshot.date); setFocusedId(node.id); }} className={`rounded-lg border bg-background px-2.5 py-2 text-left text-xs shadow-sm hover:border-primary ${focusedId === node.id ? "border-primary" : ""}`} title={`${readableNodeType(node)}: ${fullNodeLabel(node)}`}>
                      <span className="block text-[9px] uppercase tracking-wide" style={{ color: typeColor[node.type] }}>{readableNodeType(node)}</span>
                      <span className="mt-0.5 block line-clamp-2 font-medium">{fullNodeLabel(node)}</span>
                    </button>
                  ))}
                  {view === "asset" ? snapshot.assets.filter((asset) => asset.assetId === activeAssetId).map((asset) => (
                    <button key={asset.assetId} type="button" onClick={() => { clickedDate.current = snapshot.date; onSelectDate(snapshot.date); setFocusedId(asset.assetId); }} className={`rounded-lg border bg-background px-2.5 py-2 text-left text-xs shadow-sm hover:border-primary ${focusedId === asset.assetId ? "border-primary" : ""}`}>
                      <span className="block text-[9px] uppercase tracking-wide text-muted-foreground">Asset · {asset.type}</span>
                      <span className="mt-0.5 block font-medium">{asset.symbol} · {money(asset.value, snapshot.currency)}</span>
                    </button>
                  )) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {focusedNode ? (
        <div className="rounded-xl border p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-wide" style={{ color: typeColor[focusedNode.type] }}><span className="size-2 rounded-full bg-current" />{readableNodeType(focusedNode)}</div>
              <h3 className="mt-1 font-semibold">{fullNodeLabel(focusedNode)}</h3>
              <p className="text-muted-foreground mt-1 text-xs">{focusedNode.type === "PortfolioSnapshot" ? `${property(focusedNode, "snapshot_date")} · ${moneyFromNode(focusedNode)}` : focusedNode.type === "Asset" ? String(property(focusedNode, "asset_type") ?? "Asset") : String(property(focusedNode, "event_date") ?? property(focusedNode, "decision_date") ?? "")}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {connected.map((edge, index) => {
              const otherId = edge.source === focusedNode.id ? edge.target : edge.source;
              const other = nodesById.get(otherId);
              if (!other || other.type === "User" || (other.type === "PortfolioEvent" && ["investment", "tracking"].includes(String(property(other, "event_type"))))) return null;
              return <button key={`${edge.type}-${otherId}-${index}`} type="button" onClick={() => { setFocusedId(other.id); const date = String(property(other, "snapshot_date") ?? property(other, "event_date") ?? property(other, "decision_date") ?? ""); if (snapshots.some((item) => item.date === date)) onSelectDate(date); }} className="rounded-full border bg-background px-3 py-1.5 text-left text-xs hover:border-primary"><span className="font-medium">{humanRelationship(edge.type)}</span><span className="text-muted-foreground"> · {fullNodeLabel(other)}</span></button>;
            })}
          </div>
          {focusedNode.type === "Asset" ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg bg-muted/30 p-3">
                <div className="text-xs text-muted-foreground">Position on {selected.date}</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">{money(focusedAsset?.value ?? 0, selected.currency)}</div>
                {previousSnapshot ? <div className="mt-1 text-xs text-muted-foreground">Previous day ({previousSnapshot.date}): {money(previousAsset?.value ?? 0, selected.currency)}</div> : <div className="mt-1 text-xs text-muted-foreground">No earlier recorded position</div>}
                {previousSnapshot && focusedAsset && previousAsset ? <div className="mt-1 text-xs">{(focusedAsset.value - previousAsset.value) >= 0 ? "Up" : "Down"} {money(Math.abs(focusedAsset.value - previousAsset.value), selected.currency)} since the previous snapshot</div> : null}
              </div>
              <div className="rounded-lg bg-muted/30 p-3">
                <div className="text-xs text-muted-foreground">Goal context</div>
                {linkedGoals.length ? linkedGoals.map((goal) => <div key={goal.id} className="mt-1 text-sm font-medium">{fullNodeLabel(goal)} <span className="text-xs font-normal text-muted-foreground">· {String(property(goal, "status") ?? "goal unchanged")}</span></div>) : <div className="mt-1 text-sm">No directly connected goal is recorded for this asset.</div>}
                <div className="mt-2 text-xs text-muted-foreground">Check the connected decision or evidence nodes for the reason this position was held.</div>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function SnapshotAllocation({
  snapshot,
  onSelectAsset,
}: {
  snapshot: Snapshot;
  onSelectAsset: (assetId: string) => void;
}) {
  const assets = [...snapshot.assets].sort((a, b) => b.value - a.value);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>Allocation on {snapshot.date}</CardTitle>
        <CardDescription>How the selected day’s portfolio value is divided across recorded assets.</CardDescription>
      </CardHeader>
      <CardContent>
        {assets.length ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(16rem,0.8fr)] lg:items-center">
            <div className="flex flex-col gap-4">
              {assets.map((asset) => {
                const percentage = snapshot.total > 0 ? (asset.value / snapshot.total) * 100 : 0;
                return (
                  <button key={asset.assetId} type="button" onClick={() => onSelectAsset(asset.assetId)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-lg p-2 text-left transition hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{asset.name}</div>
                      <div className="text-xs text-muted-foreground">{asset.symbol} · {asset.type.replaceAll("_", " ")}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-medium tabular-nums">{money(asset.value, snapshot.currency)}</div>
                      <div className="text-xs tabular-nums text-muted-foreground">{percentage.toFixed(1)}%</div>
                    </div>
                    <div className="col-span-2 h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${percentage}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="rounded-xl bg-muted/40 p-5 lg:p-6">
              <div className="text-sm text-muted-foreground">Total portfolio value</div>
              <div className="mt-2 text-2xl font-semibold tabular-nums">{money(snapshot.total, snapshot.currency)}</div>
              <div className="mt-3 text-sm text-muted-foreground">{assets.length} recorded {assets.length === 1 ? "asset" : "assets"} on this date</div>
            </div>
          </div>
        ) : (
          <p className="rounded-lg bg-muted/30 px-4 py-6 text-sm text-muted-foreground">No asset observations are connected to this snapshot.</p>
        )}
      </CardContent>
    </Card>
  );
}

export function PortfolioGraph({
  snapshots,
  graph,
}: {
  snapshots: Snapshot[];
  graph: { nodes: GraphNode[]; edges: GraphEdge[] };
}) {
  const latestDate = snapshots.at(-1)?.date ?? "";
  const [selectedDate, setSelectedDate] = useState(latestDate);
  const [view, setView] = useState<ViewMode>("story");
  const [focusedEventId, setFocusedEventId] = useState<string | null>(null);
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [selectedDecisionId, setSelectedDecisionId] = useState("");
  const [saleReviewed, setSaleReviewed] = useState(false);

  const journeyMoments = useMemo(() => graph.nodes
    .filter((node) => node.type === "PortfolioEvent" || node.type === "Decision")
    .map((node) => ({
      ...node,
      date: String(property(node, node.type === "PortfolioEvent" ? "event_date" : "decision_date") ?? ""),
      kind: String(property(node, node.type === "PortfolioEvent" ? "event_type" : "confirmation_status") ?? (node.type === "PortfolioEvent" ? "moment" : "decision")),
      detail: String(property(node, node.type === "PortfolioEvent" ? "description" : "reasoning") ?? ""),
    }))
    .filter((node) => node.date && (node.type === "Decision" || ["starting_point", "preference", "goal", "sale_review"].includes(node.kind)))
    .sort((a, b) => a.date.localeCompare(b.date)), [graph.nodes]);

  const selected = useMemo(() =>
    snapshots.find((snapshot) => snapshot.date === selectedDate) ?? snapshots.at(-1),
  [snapshots, selectedDate]);
  const visibleMoments = journeyMoments.filter((moment) => moment.date <= selectedDate);
  const activeMoment = visibleMoments.find((moment) => moment.id === focusedEventId) ?? visibleMoments.at(-1);
  const selectableAssets = selected?.assets ?? [];
  const activeAssetId = selectableAssets.some((asset) => asset.assetId === selectedAssetId)
    ? selectedAssetId
    : selectableAssets[0]?.assetId ?? "";

  const onDateChange = (requestedDate: string) => {
    const first = snapshots[0];
    if (!requestedDate || !first) return;
    const requestedTime = Date.parse(`${requestedDate}T00:00:00Z`);
    const nearest = snapshots.reduce((best, item) =>
      Math.abs(Date.parse(`${item.date}T00:00:00Z`) - requestedTime) <
      Math.abs(Date.parse(`${best.date}T00:00:00Z`) - requestedTime) ? item : best,
    first);
    setSelectedDate(nearest.date);
    setFocusedEventId(null);
    setSelectedDecisionId("");
  };

  const visibleDecisionNodes = graph.nodes.filter((node) =>
    node.type === "Decision" && String(property(node, "decision_date") ?? "") <= selectedDate,
  );
  const activeDecision = visibleDecisionNodes.find((node) => node.id === selectedDecisionId) ?? visibleDecisionNodes.at(-1);
  const dailyChange = selected && snapshots.length > 1
    ? selected.total - (snapshots[snapshots.findIndex((item) => item.snapshotId === selected.snapshotId) - 1]?.total ?? selected.total)
    : 0;

  if (!selected || !snapshots.length) return null;

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 xl:flex-row xl:items-end xl:justify-between">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="text-muted-foreground">Move through the portfolio</span>
            <input type="date" value={selected.date} min={snapshots[0]?.date} max={snapshots.at(-1)?.date} onChange={(event) => onDateChange(event.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-foreground shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="text-muted-foreground text-sm">Inspect portfolio by</span>
            <div className="inline-flex w-fit flex-wrap rounded-lg bg-muted p-1" role="tablist" aria-label="Portfolio graph view">
              {views.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  aria-selected={view === option.id}
                  onClick={() => setView(option.id)}
                  className={`rounded-md px-3 py-1.5 text-sm transition-colors ${view === option.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {option.title}
                </button>
              ))}
            </div>
          </div>
          {view === "asset" ? (
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="text-muted-foreground">Focus on an asset</span>
              <select
                value={activeAssetId}
                onChange={(event) => setSelectedAssetId(event.target.value)}
                className="h-9 min-w-52 rounded-md border border-input bg-background px-3 text-foreground shadow-xs"
              >
                {selectableAssets.map((asset) => <option key={asset.assetId} value={asset.assetId}>{asset.name}</option>)}
              </select>
            </label>
          ) : null}
          {view === "decision" && visibleDecisionNodes.length ? (
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="text-muted-foreground">Focus on a decision</span>
              <select
                value={activeDecision?.id ?? ""}
                onChange={(event) => setSelectedDecisionId(event.target.value)}
                className="h-9 min-w-64 rounded-md border border-input bg-background px-3 text-foreground shadow-xs"
              >
                {visibleDecisionNodes.slice().reverse().map((decision) => (
                  <option key={decision.id} value={decision.id}>
                    {String(property(decision, "decision_date") ?? "")} · {shortText(property(decision, "description"), 54)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border px-3 py-2">
              <div className="text-muted-foreground text-xs">Value on {selected.date}</div>
              <div className="mt-1 font-semibold tabular-nums">{money(selected.total, selected.currency)}</div>
            </div>
            <div className="rounded-lg border px-3 py-2">
              <div className="text-muted-foreground text-xs">Daily change</div>
              <div className={`mt-1 font-semibold tabular-nums ${dailyChange < 0 ? "text-destructive" : "text-primary"}`}>
                {dailyChange >= 0 ? "+" : "−"}{money(Math.abs(dailyChange), selected.currency)}
              </div>
            </div>
            <div className="col-span-2 rounded-lg border px-3 py-2 sm:col-span-1">
              <div className="text-muted-foreground text-xs">Journey so far</div>
              <div className="mt-1 font-semibold">{visibleMoments.length} moments</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {view === "value" ? (
        <SnapshotAllocation
          snapshot={selected}
          onSelectAsset={(assetId) => {
            setSelectedAssetId(assetId);
            setView("asset");
          }}
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{view === "story" ? "Portfolio journey" : "Connected portfolio timeline"}</CardTitle>
          <CardDescription>{view === "story" ? "One entry per action or milestone. Values remain in the separate daily history." : "Select a date, moment, or asset to inspect its Relate connections."}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {view === "story" ? (
            <JourneyTimeline
              graph={graph}
              snapshots={snapshots}
              moments={journeyMoments}
              selectedId={activeMoment?.id ?? ""}
              saleReviewed={saleReviewed}
              onReviewSale={() => setSaleReviewed(true)}
              onSelect={(moment) => {
                setFocusedEventId(moment.id);
                onDateChange(moment.date);
                setFocusedEventId(moment.id);
              }}
            />
          ) : <DailyTimeline snapshots={snapshots} graph={graph} selected={selected} onSelectDate={onDateChange} view={view} focusedEventId={focusedEventId} activeAssetId={activeAssetId} />}
        </CardContent>
      </Card>
    </div>
  );
}
