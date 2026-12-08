"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { GraphViewData, GraphNodeDTO, GraphEdgeDTO } from "@/src/relate/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const colors: Record<string, string> = {
  User: "#34d399",
  Group: "#e2e8f0",
  PortfolioSnapshot: "#10b981",
  PortfolioEvent: "#22d3ee",
  Decision: "#c084fc",
  Asset: "#60a5fa",
  Goal: "#fbbf24",
  Preference: "#fb7185",
  Evidence: "#94a3b8",
};

const groups = [
  { id: "group:Asset", label: "Assets", type: "Asset", description: "Owned investments and property" },
  { id: "group:Decision", label: "Decisions", type: "Decision", description: "Investment choices and rationale" },
  { id: "group:PortfolioEvent", label: "Flow", type: "PortfolioEvent", description: "Research, goals, actions, and reviews" },
  { id: "group:PortfolioSnapshot", label: "Portfolio snapshots", type: "PortfolioSnapshot", description: "Daily values connected over time" },
] as const;

type ViewNode = {
  id: string;
  label: string;
  type: string;
  properties: Record<string, unknown>;
  graphNode?: GraphNodeDTO;
  groupType?: string;
};
type PlacedNode = ViewNode & { x: number; y: number };
const WIDTH = 1120;
const HEIGHT = 690;

function nodeName(node: GraphNodeDTO) {
  const properties = node.properties;
  return String(properties.name ?? properties.title ?? properties.description ?? properties.symbol ?? properties.category ?? node.label);
}

function dateFor(node: GraphNodeDTO) {
  const date = node.properties.snapshot_date ?? node.properties.event_date ?? node.properties.decision_date ?? node.properties.date;
  return date ? String(date).slice(0, 10) : "";
}

function shortDate(value: string) {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

function shortLabel(value: string, limit = 34) {
  return value.length > limit ? `${value.slice(0, limit - 1)}…` : value;
}

function nodeMark(node: PlacedNode) {
  if (node.type === "User") return "YOU";
  if (node.type === "Group") return node.label === "Portfolio snapshots" ? "₹" : node.label.slice(0, 1).toUpperCase();
  if (node.type === "Asset") return String(node.graphNode?.properties.symbol ?? node.label).slice(0, 4).toUpperCase();
  if (node.type === "PortfolioSnapshot") return "₹";
  return node.type.slice(0, 1).toUpperCase();
}

function ConnectedGraph({
  nodes,
  edges,
  worldWidth,
  onSelect,
}: {
  nodes: PlacedNode[];
  edges: GraphEdgeDTO[];
  worldWidth: number;
  onSelect: (node: ViewNode) => void;
}) {
  const boardRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; startX: number; startY: number; moved: boolean } | null>(null);
  const pressedNodeId = useRef<string | null>(null);
  const [camera, setCamera] = useState({ x: Math.max(0, worldWidth - WIDTH), y: 0, width: WIDTH, height: HEIGHT });
  const [hoveredEdge, setHoveredEdge] = useState<number | null>(null);
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const edgesToDraw = edges.filter((edge) => nodesById.has(edge.source) && nodesById.has(edge.target));
  const zoom = Math.round((WIDTH / camera.width) * 100);
  const zoomAt = (factor: number, point = { x: camera.x + camera.width / 2, y: camera.y + camera.height / 2 }) => {
    const width = Math.max(WIDTH / 3, Math.min(Math.max(WIDTH * 2.5, worldWidth), camera.width * factor));
    const height = width * (HEIGHT / WIDTH);
    const ratio = width / camera.width;
    setCamera({ x: point.x - (point.x - camera.x) * ratio, y: point.y - (point.y - camera.y) * ratio, width, height });
  };
  useEffect(() => {
    const board = boardRef.current;
    const svg = board?.querySelector("svg");
    if (!board || !svg) return;
    const handleWheel = (event: globalThis.WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const rect = svg.getBoundingClientRect();
      if (event.ctrlKey || event.metaKey) {
        const normalizedX = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
        const normalizedY = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
        const factor = Math.exp(event.deltaY * 0.001);
        setCamera((current) => {
          const width = Math.max(WIDTH / 3, Math.min(Math.max(WIDTH * 2.5, worldWidth), current.width * factor));
          const height = width * (HEIGHT / WIDTH);
          const worldX = current.x + normalizedX * current.width;
          const worldY = current.y + normalizedY * current.height;
          return { x: worldX - normalizedX * width, y: worldY - normalizedY * height, width, height };
        });
        return;
      }
      const deltaX = event.shiftKey ? event.deltaY : event.deltaX;
      const deltaY = event.shiftKey ? 0 : event.deltaY;
      setCamera((current) => ({
        ...current,
        x: current.x + (deltaX / rect.width) * current.width,
        y: current.y + (deltaY / rect.height) * current.height,
      }));
    };
    board.addEventListener("wheel", handleWheel, { passive: false });
    return () => board.removeEventListener("wheel", handleWheel);
  }, [worldWidth]);
  const handlePanStart = (event: PointerEvent<SVGSVGElement>) => {
    event.preventDefault();
    const target = event.target;
    pressedNodeId.current = target instanceof Element
      ? target.closest<SVGGElement>("[data-relate-node]")?.dataset.relateNode ?? null
      : null;
    drag.current = { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handlePanMove = (event: PointerEvent<SVGSVGElement>) => {
    const current = drag.current;
    if (!current || !(event.buttons & 1)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (Math.hypot(event.clientX - current.startX, event.clientY - current.startY) > 4) current.moved = true;
    current.x = event.clientX;
    current.y = event.clientY;
    if (current.moved) setCamera((value) => ({ ...value, x: value.x - (dx / rect.width) * value.width, y: value.y - (dy / rect.height) * value.height }));
  };
  const handlePanEnd = (selectNode: boolean) => {
    const didMove = drag.current?.moved ?? false;
    const nodeId = pressedNodeId.current;
    drag.current = null;
    pressedNodeId.current = null;
    if (selectNode && !didMove && nodeId) {
      const node = nodesById.get(nodeId);
      if (node) onSelect(node);
    }
  };
  return (
    <div ref={boardRef} className="relative overflow-hidden rounded-xl bg-[#fbfaf7]">
    <div className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-lg border border-slate-200 bg-white/95 p-1 text-slate-800 shadow-sm">
      <button type="button" aria-label="Zoom out" onClick={() => zoomAt(1.2)} className="size-8 rounded text-base hover:bg-slate-100">−</button>
      <span className="min-w-11 text-center text-[11px] tabular-nums text-slate-500">{zoom}%</span>
      <button type="button" aria-label="Zoom in" onClick={() => zoomAt(0.82)} className="size-8 rounded text-base hover:bg-slate-100">+</button>
      <button type="button" onClick={() => { const height = worldWidth * HEIGHT / WIDTH; setCamera({ x: 0, y: (HEIGHT - height) / 2, width: worldWidth, height }); }} className="rounded px-2 py-1.5 text-[11px] text-slate-600 hover:bg-slate-100">Fit all</button>
    </div>
    <div className="absolute bottom-3 left-3 z-10 rounded-md bg-white/90 px-2.5 py-1.5 text-[11px] text-slate-500 shadow-sm">Drag or wheel to pan · Ctrl+wheel to zoom · click a node to open</div>
    <svg viewBox={`${camera.x} ${camera.y} ${camera.width} ${camera.height}`} onPointerDown={handlePanStart} onPointerMove={handlePanMove} onPointerUp={() => handlePanEnd(true)} onPointerCancel={() => handlePanEnd(false)} className="h-[min(72vh,780px)] min-h-[460px] w-full touch-none cursor-grab active:cursor-grabbing select-none" style={{ userSelect: "none", WebkitUserSelect: "none" }} role="group" aria-label="Interactive connected graph">
      <defs>
        <pattern id="board-dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.15" fill="#cbd5e1" /></pattern>
        <marker id="relate-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" /></marker>
      </defs>
      <rect x={camera.x} y={camera.y} width={camera.width} height={camera.height} fill="#fbfaf7" />
      <rect x={camera.x} y={camera.y} width={camera.width} height={camera.height} fill="url(#board-dots)" />
      {edgesToDraw.map((edge, index) => {
        const source = nodesById.get(edge.source)!;
        const target = nodesById.get(edge.target)!;
        const dx = target.x - source.x;
        const dy = target.y - source.y;
        const length = Math.max(1, Math.hypot(dx, dy));
        const offset = 34;
        const x1 = source.x + (dx / length) * offset;
        const y1 = source.y + (dy / length) * offset;
        const x2 = target.x - (dx / length) * offset;
        const y2 = target.y - (dy / length) * offset;
        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;
        return <g key={`${edge.source}-${edge.type}-${edge.target}-${index}`}>
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth="18" onMouseEnter={() => setHoveredEdge(index)} onMouseLeave={() => setHoveredEdge(null)} />
          <line x1={x1} y1={y1} x2={x2} y2={y2} onMouseEnter={() => setHoveredEdge(index)} onMouseLeave={() => setHoveredEdge(null)} stroke={edge.type === "BROWSE" ? "#cbd5e1" : hoveredEdge === index ? "#334155" : "#a8b3c2"} strokeDasharray={edge.type === "BROWSE" ? "5 6" : undefined} strokeOpacity={hoveredEdge === index ? ".95" : ".58"} strokeWidth={hoveredEdge === index ? "2.2" : "1.4"} markerEnd="url(#relate-arrow)" />
          {hoveredEdge === index ? <g pointerEvents="none"><rect x={midX - 56} y={midY - 18} width="112" height="26" rx="7" fill="#1e293b" /><text x={midX} y={midY} textAnchor="middle" fill="#fff" fontSize="10" fontFamily="ui-monospace, monospace">{edge.type}</text></g> : null}
        </g>;
      })}
      {nodes.map((node) => {
        const color = colors[node.type] ?? "#cbd5e1";
        const radius = node.type === "User" ? 37 : node.type === "Group" ? 32 : node.type === "PortfolioSnapshot" ? 13 : 25;
        const rawSubtitle = node.groupType ? node.properties.description : node.graphNode ? dateFor(node.graphNode) : "";
        const subtitle = node.type === "PortfolioSnapshot" ? shortDate(String(rawSubtitle)) : rawSubtitle;
        const title = node.graphNode ? nodeName(node.graphNode) : node.label;
        const textLabel = node.type === "User" ? "Investor" : node.type === "Group" ? node.label : shortLabel(title, 18);
        return <g key={node.id} data-relate-node={node.id} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(node); } }} tabIndex={0} role="button" aria-label={`${node.type}: ${title}`} className="cursor-pointer outline-none">
          <title>{node.type === "User" ? String(node.properties.name ?? node.label) : `${node.type}: ${title}`}</title>
          <circle cx={node.x} cy={node.y} r={radius + 6} fill={color} opacity=".14" className="transition-opacity hover:opacity-35" />
          <circle cx={node.x} cy={node.y} r={radius} fill="#fff" stroke={color} strokeWidth="2.2" />
          <text x={node.x} y={node.y + 4} textAnchor="middle" fill="#334155" fontSize={node.type === "User" || node.type === "Group" ? 10 : 9} fontWeight="700">{nodeMark(node)}</text>
          {node.type !== "PortfolioSnapshot" ? <text x={node.x} y={node.y + radius + 18} textAnchor="middle" fill="#334155" fontSize="11" fontWeight="600">{shortLabel(textLabel, 24)}</text> : null}
          {subtitle ? <text x={node.x} y={node.y + radius + (node.type === "PortfolioSnapshot" ? 17 : 33)} textAnchor="middle" fill="#64748b" fontSize="9">{shortLabel(String(subtitle), 28)}</text> : null}
        </g>;
      })}
    </svg>
    </div>
  );
}

export function RelateGraphExplorer({ graph }: { graph: GraphViewData }) {
  const [focusId, setFocusId] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const nodesById = useMemo(() => new Map(graph.nodes.map((node) => [node.id, node])), [graph.nodes]);
  const root = graph.nodes.find((node) => node.type === "User");
  const focus = focusId ? nodesById.get(focusId) : undefined;
  const selectedGroup = focusId?.startsWith("group:") ? groups.find((group) => group.id === focusId) : undefined;
  const directEdges = focus ? graph.edges.filter((edge) => edge.source === focus.id || edge.target === focus.id) : [];

  const scene = useMemo(() => {
    const placed: PlacedNode[] = [];
    const edges: GraphEdgeDTO[] = [];
    if (!root) return { nodes: placed, edges, width: WIDTH };
    if (!focusId) {
      placed.push({ ...root, graphNode: root, x: WIDTH / 2, y: HEIGHT / 2 });
      return { nodes: placed, edges, width: WIDTH };
    }
    if (focus?.type === "User") {
      placed.push({ ...focus, graphNode: focus, x: WIDTH / 2, y: HEIGHT / 2 });
      const positions = [
        { x: WIDTH / 2 - 300, y: HEIGHT / 2 - 130 },
        { x: WIDTH / 2 + 300, y: HEIGHT / 2 - 130 },
        { x: WIDTH / 2 - 300, y: HEIGHT / 2 + 130 },
        { x: WIDTH / 2 + 300, y: HEIGHT / 2 + 130 },
      ];
      groups.forEach((group, index) => {
        const count = graph.nodes.filter((node) => node.type === group.type).length;
        placed.push({ id: group.id, label: group.label, type: "Group", groupType: group.type, properties: { description: `${count} ${group.label.toLowerCase()}` }, ...positions[index] });
        edges.push({ source: focus.id, target: group.id, type: "BROWSE" });
      });
      return { nodes: placed, edges, width: WIDTH };
    }
    if (selectedGroup) {
      const members = graph.nodes.filter((node) => node.type === selectedGroup.type);
      if (selectedGroup.type === "PortfolioSnapshot") {
        const sorted = [...members].sort((a, b) => dateFor(a).localeCompare(dateFor(b)));
        const worldWidth = Math.max(WIDTH, sorted.length * 42 + 100);
        sorted.forEach((node, index) => placed.push({ ...node, graphNode: node, x: 55 + index * 42, y: HEIGHT / 2 }));
        const memberIds = new Set(members.map((node) => node.id));
        return { nodes: placed, edges, width: worldWidth };
      }

      const memberIds = new Set(members.map((node) => node.id));
      const columns = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(members.length * 1.35))));
      const rows = Math.ceil(members.length / columns);
      members.forEach((node, index) => {
        const row = Math.floor(index / columns);
        const column = index % columns;
        const inRow = Math.min(columns, members.length - row * columns);
        const x = WIDTH / 2 + (column - (inRow - 1) / 2) * 245;
        const y = rows === 1 ? HEIGHT / 2 - 15 : 135 + row * (420 / (rows - 1));
        placed.push({ ...node, graphNode: node, x, y });
      });
      edges.push(...graph.edges.filter((edge) => memberIds.has(edge.source) && memberIds.has(edge.target)));
      return { nodes: placed, edges, width: WIDTH };
    }
    if (focus) {
      let visualEdges = directEdges;
      if (focus.type === "Asset") {
        const observations = directEdges.filter((edge) => edge.type === "OBSERVED_IN");
        const latest = observations.reduce<GraphEdgeDTO | undefined>((best, edge) => {
          const candidateDate = dateFor(nodesById.get(edge.target)!);
          return !best || candidateDate > dateFor(nodesById.get(best.target)!) ? edge : best;
        }, undefined);
        visualEdges = directEdges.filter((edge) => edge.type !== "OBSERVED_IN" || edge === latest);
      }
      const visualNeighborIds = [...new Set(visualEdges.map((edge) => edge.source === focus.id ? edge.target : edge.source))]
        .filter((id) => nodesById.get(id)?.type !== "User");
      const visualNeighbors = visualNeighborIds.map((id) => nodesById.get(id)).filter((node): node is GraphNodeDTO => node !== undefined);
      const neighborhood = [focus, ...visualNeighbors];
      const center = { x: WIDTH / 2, y: HEIGHT / 2 };
      const neighborsOnly = neighborhood.filter((node) => node.id !== focus.id);
      placed.push({ ...focus, graphNode: focus, ...center });
      neighborsOnly.forEach((node, index) => {
        const angle = (Math.PI * 2 * index) / Math.max(1, neighborsOnly.length) - Math.PI / 2;
        placed.push({ ...node, graphNode: node, x: center.x + Math.cos(angle) * 280, y: center.y + Math.sin(angle) * 235 });
      });
      const visibleIds = new Set(neighborhood.map((node) => node.id));
      edges.push(...visualEdges.filter((edge) => visibleIds.has(edge.source) && visibleIds.has(edge.target)));
    }
    return { nodes: placed, edges, width: WIDTH };
  }, [root, focusId, focus, selectedGroup, directEdges, graph.nodes, graph.edges, nodesById]);

  const selectedProperties = focus?.properties;
  const navigate = (id: string) => {
    if (focusId && focusId !== id && nodesById.get(focusId)?.type !== "User") setHistory((current) => [...current, focusId]);
    setFocusId(id);
  };
  const goTo = (id: string | null, path: string[]) => {
    setHistory(path);
    setFocusId(id);
  };
  const crumbLabel = (id: string) => groups.find((group) => group.id === id)?.label ?? nodesById.get(id)?.label ?? id;

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#fbfaf7]">
            {scene.nodes.length ? <ConnectedGraph key={focusId ?? "root"} nodes={scene.nodes} edges={scene.edges} worldWidth={scene.width} onSelect={(node) => navigate(node.id)} /> : <div className="h-[460px]" />}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => goTo(null, [])} className="rounded-md border px-3 py-1.5 text-xs">Investor</button>
            {history.map((id, index) => <span key={`${id}-${index}`} className="flex items-center gap-2 text-xs"><span className="text-muted-foreground">/</span><button type="button" onClick={() => goTo(id, history.slice(0, index))} className="text-muted-foreground hover:text-foreground">{crumbLabel(id)}</button></span>)}
            {focus && focus.type !== "User" ? <span className="text-muted-foreground text-xs">/ {nodeName(focus)}</span> : null}
            {selectedGroup ? <span className="text-muted-foreground text-xs">/ {selectedGroup.label}</span> : null}
            {selectedGroup ? <span className="text-muted-foreground text-xs">Click a node to open only its direct connections.</span> : null}
          </div>
        </CardContent>
      </Card>

      {focus?.type === "User" ? (
        <Card><CardHeader><CardTitle className="text-base">{String(focus.properties.name ?? focus.label)}</CardTitle><CardDescription>Choose a high-level part of this portfolio graph.</CardDescription></CardHeader></Card>
      ) : null}

      {focus && !selectedGroup && focus.type !== "User" ? (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">{nodeName(focus)}</CardTitle><CardDescription><span style={{ color: colors[focus.type] }}>{focus.type}</span> · {focus.id} · {directEdges.length} direct connections</CardDescription></CardHeader>
          <CardContent className="grid gap-4 lg:grid-cols-2">
            <div><h3 className="mb-2 text-sm font-semibold">Properties</h3><pre className="max-h-96 overflow-auto rounded-lg bg-muted/50 p-3 text-xs">{JSON.stringify(selectedProperties, null, 2)}</pre></div>
            <div><h3 className="mb-2 text-sm font-semibold">Direct connections</h3><div className="flex max-h-96 flex-col gap-2 overflow-auto">
              {directEdges.map((edge, index) => {
                const otherId = edge.source === focus.id ? edge.target : edge.source;
                const other = nodesById.get(otherId);
                if (!other || other.type === "User") return null;
                return <button key={`${edge.type}-${otherId}-${index}`} type="button" onClick={() => navigate(other.id)} className="rounded-lg border p-3 text-left hover:border-primary"><div className="font-mono text-xs font-semibold text-primary">{edge.source === focus.id ? "→" : "←"} {edge.type}</div><div className="mt-1 text-sm">{nodeName(other)} <span className="text-muted-foreground">· {other.type}</span></div><code className="mt-1 block break-all text-[10px] text-muted-foreground">{other.id}</code>{edge.properties && Object.keys(edge.properties).length ? <pre className="mt-2 overflow-auto rounded bg-muted/50 p-2 text-[10px]">{JSON.stringify(edge.properties, null, 2)}</pre> : null}</button>;
              })}
            </div></div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
