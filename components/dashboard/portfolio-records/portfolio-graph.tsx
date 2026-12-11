"use client";

import { useMemo, useState } from "react";
import { ArrowRightLeft, Banknote, CircleDollarSign, ExternalLink, Goal, House, Lightbulb, Wallet } from "lucide-react";

type GraphNode = { id: string; label: string; type: string; properties: Record<string, unknown> };
type GraphEdge = { source: string; target: string; type: string; properties?: Record<string, unknown> };
type Graph = { nodes: GraphNode[]; edges: GraphEdge[] };
type Moment = GraphNode & { date: string; kind: "decision" | "event" };

const valueOf = (node: GraphNode, key: string) => node.properties[key];
const money = (value: number, currency = "INR") => new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
const titleOf = (node: GraphNode) => String(valueOf(node, "title") ?? valueOf(node, "description") ?? valueOf(node, "name") ?? valueOf(node, "symbol") ?? node.label);
const relationshipNames: Record<string, string> = {
  INVOLVES: "Investment action", INVESTED_IN: "Investment action", MOTIVATED_BY: "Goal behind it", RELATES_TO_GOAL: "Goal connected to it", SUPPORTS_GOAL: "Supports this goal", INFLUENCED_BY: "Preference considered", REFLECTS_PREFERENCE: "Preference considered", SUPPORTED_BY: "Research or note", LED_TO: "Led to this choice", AFFECTS: "Affects this goal", ABOUT_ASSET: "About this asset", USED_RESEARCH: "Research considered", CONSIDERED: "Preference considered", RECORDED_DECISION: "Decision recorded", REVISES: "Revises an earlier decision", FOLLOWED_BY: "Next recorded step",
};

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${date}T00:00:00`));
}

function momentLabel(moment: Moment) {
  if (moment.kind === "decision") return "Investment decision";
  const type = String(valueOf(moment, "event_type") ?? "moment");
  const names: Record<string, string> = { cashflow: "Cash flow", income: "Income", investment: "Investment", investment_action: "Investment action", starting_point: "Starting point", preference: "Preference", goal: "Goal set", sale_review: "Sale considered" };
  return names[type] ?? type.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function IconForMoment({ moment }: { moment: Moment }) {
  const type = String(valueOf(moment, "event_type") ?? "");
  const Icon = moment.kind === "decision" ? ArrowRightLeft : type === "income" ? Banknote : type === "cashflow" ? Wallet : type.includes("goal") ? Goal : type.includes("property") || type.includes("land") ? House : type === "preference" ? Lightbulb : CircleDollarSign;
  return <Icon className="size-4" aria-hidden="true" />;
}

function connectedNodes(moment: Moment, graph: Graph, nodesById: Map<string, GraphNode>) {
  return graph.edges.flatMap((edge) => {
    if (edge.source !== moment.id && edge.target !== moment.id) return [];
    const otherId = edge.source === moment.id ? edge.target : edge.source;
    const node = nodesById.get(otherId);
    if (!node || node.type === "User" || node.type === "PortfolioSnapshot") return [];
    return [{ edge, node }];
  }).filter((item, index, all) => all.findIndex((other) => other.node.id === item.node.id && other.edge.type === item.edge.type) === index);
}

function MomentContext({ moment, graph, nodesById }: { moment: Moment; graph: Graph; nodesById: Map<string, GraphNode> }) {
  const related = connectedNodes(moment, graph, nodesById);
  const groups = [
    { title: "Investments", types: ["Asset"] },
    { title: "Goals", types: ["Goal"] },
    { title: "What shaped this", types: ["Preference", "Evidence"] },
    { title: "Connected moment", types: ["PortfolioEvent", "Decision"] },
  ];
  const description = String(valueOf(moment, "reasoning") ?? valueOf(moment, "description") ?? "");

  return <div className="border-t border-border/70 px-4 pb-4 pt-4 sm:px-5">
    {description ? <p className="mb-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
    <div className="grid gap-4 sm:grid-cols-2">
      {groups.map((group) => {
        const rows = related.filter(({ node }) => group.types.includes(node.type));
        if (!rows.length) return null;
        return <section key={group.title}>
          <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{group.title}</h4>
          <div className="flex flex-col gap-2">
            {rows.map(({ edge, node }) => {
              const secondary = node.type === "Asset" ? [String(valueOf(node, "symbol") ?? ""), String(valueOf(node, "asset_type") ?? "").replaceAll("_", " ")].filter(Boolean).join(" · ") : node.type === "Goal" ? [valueOf(node, "target_date") ? `Target ${String(valueOf(node, "target_date"))}` : "", valueOf(node, "target_amount") ? money(Number(valueOf(node, "target_amount"))) : ""].filter(Boolean).join(" · ") : node.type === "Preference" ? String(valueOf(node, "value") ?? "").replaceAll("-", " ") : node.type === "Evidence" ? String(valueOf(node, "evidence_type") ?? "Research or note").replaceAll("_", " ") : String(valueOf(node, node.type === "Decision" ? "decision_date" : "event_date") ?? "");
              const excerpt = node.type === "Evidence" ? String(valueOf(node, "content") ?? "") : "";
              return <div key={`${edge.type}-${node.id}`} className="rounded-lg border bg-background/80 px-3 py-2.5">
                <div className="text-[10px] font-medium text-muted-foreground">{relationshipNames[edge.type] ?? edge.type.replaceAll("_", " ").toLowerCase()}</div>
                <div className="mt-0.5 flex items-start justify-between gap-3"><span className="text-sm font-medium leading-snug">{titleOf(node)}</span><ExternalLink className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" /></div>
                {secondary ? <div className="mt-1 text-xs capitalize text-muted-foreground">{secondary}</div> : null}
                {excerpt ? <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted-foreground">{excerpt}</p> : null}
              </div>;
            })}
          </div>
        </section>;
      })}
    </div>
    {!related.length ? <p className="text-sm text-muted-foreground">There are no other Relate records connected to this moment yet.</p> : null}
  </div>;
}

export function PortfolioGraph({ graph }: { graph: Graph }) {
  const moments = useMemo(() => graph.nodes
    .filter((node) => node.type === "Decision" || node.type === "PortfolioEvent")
    // A trade's event records the decision. Keep one timeline card and show
    // the event under that decision's connected records.
    .filter((node) => node.type !== "PortfolioEvent" || !graph.edges.some((edge) => edge.type === "RECORDED_DECISION" && edge.source === node.id))
    .map((node): Moment | null => {
      const isDecision = node.type === "Decision";
      const date = String(valueOf(node, isDecision ? "decision_date" : "event_date") ?? "");
      return date ? { ...node, date, kind: isDecision ? "decision" : "event" } : null;
    })
    .filter((moment): moment is Moment => moment !== null)
    .sort((a, b) => b.date.localeCompare(a.date)), [graph.nodes, graph.edges]);
  const [selectedId, setSelectedId] = useState(moments[0]?.id ?? "");
  const selectedIdValue = moments.some((moment) => moment.id === selectedId) ? selectedId : moments[0]?.id;
  const nodesById = useMemo(() => new Map(graph.nodes.map((node) => [node.id, node])), [graph.nodes]);
  const grouped = moments.reduce<Record<string, Moment[]>>((groups, moment) => {
    (groups[moment.date.slice(0, 4)] ??= []).push(moment);
    return groups;
  }, {});
  const decisionCount = moments.filter((moment) => moment.kind === "decision").length;

  if (!moments.length) return <p className="rounded-xl border p-6 text-sm text-muted-foreground">No decisions or meaningful portfolio moments have been recorded in Relate yet.</p>;

  return <div className="flex flex-col gap-6">
    <header className="flex flex-wrap items-end justify-between gap-3 border-b pb-4">
      <div><h2 className="text-xl font-semibold tracking-tight">The story so far</h2><p className="mt-1 text-sm text-muted-foreground">A record of what changed, what you chose, and what mattered along the way.</p></div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground"><span className="rounded-full border px-2.5 py-1">{moments.length} moments</span><span className="rounded-full border px-2.5 py-1">{decisionCount} decisions</span></div>
    </header>

    <div className="relative mx-auto w-full max-w-6xl">
      <div aria-hidden="true" className="absolute bottom-5 left-[19px] top-5 w-px bg-gradient-to-b from-primary/50 via-border to-border md:left-1/2" />
      {Object.entries(grouped).sort(([a], [b]) => b.localeCompare(a)).map(([year, entries]) => <section key={year} className="relative">
        <div className="relative z-10 mb-4 flex justify-center md:mb-5"><span className="rounded-full border bg-background px-4 py-1 text-xs font-semibold tabular-nums text-muted-foreground shadow-sm">{year}</span></div>
        <ol className="flex flex-col gap-4 md:gap-5">
          {entries.map((moment, index) => {
            const selected = moment.id === selectedIdValue;
            const isDecision = moment.kind === "decision";
            const amountMinor = Number(valueOf(moment, "amount_minor") ?? 0);
            const currency = String(valueOf(moment, "currency") ?? "INR");
            const connections = connectedNodes(moment, graph, nodesById).filter(({ node }) => ["Asset", "Goal", "Preference", "Evidence"].includes(node.type));
            const isLeft = index % 2 === 0;
            const desktopPlacement = isLeft ? "md:col-start-1 md:pr-5" : "md:col-start-3 md:pl-5";
            return <li key={moment.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-start md:grid-cols-[minmax(0,1fr)_3.5rem_minmax(0,1fr)]">
              <div className={`relative z-10 col-start-1 row-start-1 mt-4 flex size-10 items-center justify-center rounded-full border-4 border-background shadow-sm md:col-start-2 md:mx-auto ${isDecision ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}><IconForMoment moment={moment} /></div>
              <article className={`col-start-2 row-start-1 overflow-hidden rounded-xl border bg-card shadow-sm transition-all md:col-span-1 ${desktopPlacement} ${selected ? "border-primary/60 ring-2 ring-primary/10 shadow-md" : "hover:border-primary/35 hover:shadow-md"}`}>
                <button type="button" aria-expanded={selected} aria-pressed={selected} onClick={() => setSelectedId(moment.id)} className="block w-full p-4 text-left sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"><span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{formatDate(moment.date)}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${isDecision ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>{momentLabel(moment)}</span></div>
                  <h3 className="mt-2 text-base font-semibold leading-snug sm:text-lg">{titleOf(moment)}</h3>
                  {amountMinor > 0 ? <div className="mt-2 text-sm font-semibold tabular-nums">{money(amountMinor / 100, currency)}</div> : null}
                  {connections.length ? <div className="mt-3 flex flex-wrap gap-1.5">{connections.slice(0, 3).map(({ edge, node }) => <span key={`${edge.type}-${node.id}`} className="inline-flex max-w-full items-center gap-1 rounded-md bg-muted/55 px-2 py-1 text-[10px] text-muted-foreground"><span className="font-medium text-foreground/80">{relationshipNames[edge.type] ?? edge.type.replaceAll("_", " ").toLowerCase()}:</span><span className="truncate">{titleOf(node)}</span></span>)}</div> : null}
                  <span className="mt-3 block text-xs font-medium text-primary">{selected ? "Connections shown below" : "Open this moment"}</span>
                </button>
                {selected ? <MomentContext moment={moment} graph={graph} nodesById={nodesById} /> : null}
              </article>
            </li>;
          })}
        </ol>
      </section>)}
    </div>
  </div>;
}
