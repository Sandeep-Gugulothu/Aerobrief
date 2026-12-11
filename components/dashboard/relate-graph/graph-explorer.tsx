"use client";

import cytoscape, { type Core, type ElementDefinition } from "cytoscape";
import { useEffect, useMemo, useRef, useState } from "react";
import { Focus, Search, Share2, X } from "lucide-react";

import { cn } from "@/lib/utils";
import type { GraphEdgeDTO, GraphNodeDTO, GraphViewData } from "@/src/relate/types";

const TYPE_COLORS: Record<GraphNodeDTO["type"], string> = {
  User: "#3c7898",
  Goal: "#e7bd59",
  Decision: "#a77ad4",
  Asset: "#5796d1",
  Evidence: "#9aa5b1",
  Preference: "#db7188",
  PortfolioSnapshot: "#52aa8c",
  PortfolioEvent: "#3ca9b4",
  PlanningNote: "#8d9ab0",
};

const NODE_TYPES = Object.keys(TYPE_COLORS) as GraphNodeDTO["type"][];

function nodeTitle(node: GraphNodeDTO) {
  const p = node.properties;
  return String(
    p.name ?? p.title ?? p.symbol ?? p.description ?? p.category ??
    p.snapshot_date ?? p.decision_date ?? p.event_date ?? node.label,
  );
}

function propertyText(value: unknown) {
  if (value == null || typeof value === "object") return null;
  const text = String(value).trim();
  return text ? text : null;
}

function nodeSearchText(node: GraphNodeDTO) {
  return [nodeTitle(node), node.type, node.id, ...Object.values(node.properties).map(propertyText)]
    .filter(Boolean).join(" ").toLowerCase();
}

function makeElements(graph: GraphViewData): ElementDefinition[] {
  const grouped = new Map<GraphNodeDTO["type"], GraphNodeDTO[]>();
  for (const node of graph.nodes) {
    const group = grouped.get(node.type) ?? [];
    group.push(node);
    grouped.set(node.type, group);
  }
  const snapshots = (grouped.get("PortfolioSnapshot") ?? [])
    .sort((a, b) => String(a.properties.snapshot_date ?? a.id).localeCompare(String(b.properties.snapshot_date ?? b.id)));
  const snapshotIndex = new Map(snapshots.map((node, index) => [node.id, index]));
  const positionFor = (node: GraphNodeDTO, index: number) => {
    const columns = Math.max(1, (grouped.get(node.type) ?? [node]).length);
    const centered = (index - (columns - 1) / 2);
    switch (node.type) {
      case "User": return { x: 0, y: -400 };
      case "Goal": return { x: -455 + centered * 165, y: -220 };
      case "Asset": return { x: 270 + (index % 5) * 130, y: -220 + Math.floor(index / 5) * 120 };
      case "Preference": return { x: -650 + index * 145, y: 0 };
      case "Evidence": return { x: -320 + (index % 6) * 125, y: 80 + Math.floor(index / 6) * 52 };
      case "Decision": return { x: -450 + (index % 5) * 225, y: 220 + Math.floor(index / 5) * 105 };
      case "PortfolioEvent": return { x: -500 + (index % 10) * 111, y: 550 + Math.floor(index / 10) * 50 };
      case "PlanningNote": return { x: 0, y: 100 };
      case "PortfolioSnapshot": {
        const snapshot = snapshotIndex.get(node.id) ?? 0;
        return { x: ((snapshot % 20) - 9.5) * 32, y: 900 + Math.floor(snapshot / 20) * 32 };
      }
    }
  };
  const nodes: ElementDefinition[] = graph.nodes.map((node, index) => {
    const indexInType = (grouped.get(node.type) ?? []).findIndex((item) => item.id === node.id);
    const title = nodeTitle(node);
    const label = node.type === "PortfolioSnapshot" ? "" : title.length > 19 ? `${title.slice(0, 18)}…` : title;
    return {
      group: "nodes",
      data: {
        id: node.id, title, label, type: node.type, color: TYPE_COLORS[node.type],
        snapshotDate: node.type === "PortfolioSnapshot" ? String(node.properties.snapshot_date ?? "") : "",
      },
      position: positionFor(node, indexInType >= 0 ? indexInType : index),
    };
  });
  const ids = new Set(graph.nodes.map((node) => node.id));
  const edges: ElementDefinition[] = graph.edges
    .filter((edge) => ids.has(edge.source) && ids.has(edge.target))
    .map((edge, index) => ({
      group: "edges",
      data: {
        id: `edge-${index}-${edge.source}-${edge.target}`,
        source: edge.source,
        target: edge.target,
        type: edge.type,
        properties: edge.properties ?? {},
      },
    }));
  return [...nodes, ...edges];
}

function relationshipLabel(edge: GraphEdgeDTO) {
  return `${edge.source} ${edge.type} ${edge.target}`;
}

export function RelateGraphExplorer({ graph, initialNodeId }: { graph: GraphViewData; initialNodeId?: string | null }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  const initialPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [selectedSnapshotDate, setSelectedSnapshotDate] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [visibleTypes, setVisibleTypes] = useState<Set<string>>(
    () => new Set(NODE_TYPES.filter((type) => type !== "PortfolioSnapshot")),
  );
  const [ready, setReady] = useState(false);

  const nodesById = useMemo(() => new Map(graph.nodes.map((node) => [node.id, node])), [graph.nodes]);
  const edgesById = useMemo(() => new Map(graph.edges.map((edge, i) => [`edge-${i}-${edge.source}-${edge.target}`, edge])), [graph.edges]);
  const elements = useMemo(() => makeElements(graph), [graph]);
  const snapshotDates = useMemo(() => Array.from(new Set(
    graph.nodes
      .filter((node) => node.type === "PortfolioSnapshot")
      .map((node) => String(node.properties.snapshot_date ?? ""))
      .filter(Boolean),
  )).sort(), [graph.nodes]);
  const visibleNodeIds = useMemo(() => new Set(graph.nodes.filter((node) => (
    node.type === "PortfolioSnapshot"
      ? selectedSnapshotDate !== null && String(node.properties.snapshot_date ?? "") === selectedSnapshotDate
      : visibleTypes.has(node.type)
  )).map((node) => node.id)), [graph.nodes, selectedSnapshotDate, visibleTypes]);
  const visibleConnectionCount = graph.edges.filter((edge) => visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target)).length;
  const selectedNode = selectedNodeId ? nodesById.get(selectedNodeId) : undefined;
  const selectedEdge = selectedEdgeId ? edgesById.get(selectedEdgeId) : undefined;
  const searchMatches = query.trim()
    ? graph.nodes.filter((node) => nodeSearchText(node).includes(query.trim().toLowerCase())).slice(0, 8)
    : [];

  useEffect(() => {
    if (!containerRef.current) return;
    const cy = cytoscape({
      container: containerRef.current,
      elements,
      minZoom: 0.12,
      maxZoom: 3,
      boxSelectionEnabled: false,
      autoungrabify: false,
      style: [
        { selector: "node", style: {
          label: "data(label)", color: "#26333d", "font-size": "11px", "font-family": "Arial, sans-serif",
          "text-wrap": "ellipsis", "text-max-width": "66px", "text-valign": "center", "text-halign": "center",
          "text-outline-color": "#ffffff", "text-outline-width": 2, "background-color": "data(color)",
          width: 58, height: 58, shape: "ellipse", "border-width": 1.5, "border-color": "#ffffff", "border-opacity": 0.9,
          "overlay-opacity": 0, "z-index": 2,
        } },
        { selector: 'node[type = "User"]', style: { width: 76, height: 76, shape: "ellipse", "font-size": "13px", "font-weight": 700, color: "#ffffff", "text-outline-width": 2, "border-width": 3, "border-color": "#ffffff" } },
        { selector: 'node[type = "PortfolioSnapshot"]', style: { label: "", width: 9, height: 9, shape: "ellipse", "background-color": "data(color)", "border-width": 0 } },
        { selector: 'node[type = "Goal"]', style: { width: 96, height: 96, "font-size": "12px", "font-weight": 700 } },
        { selector: 'node[type = "Asset"]', style: { width: 88, height: 88, "font-size": "11px", "font-weight": 700 } },
        { selector: 'node[type = "Preference"]', style: { width: 76, height: 76 } },
        { selector: 'node[type = "Decision"]', style: { width: 88, height: 46, shape: "round-rectangle", "font-weight": 600 } },
        { selector: 'node[type = "Evidence"]', style: { width: 76, height: 38, shape: "round-rectangle", "font-size": "9px" } },
        { selector: 'node[type = "PortfolioEvent"]', style: { width: 62, height: 30, shape: "round-rectangle", "font-size": "8px", "text-max-width": "54px" } },
        { selector: "edge", style: {
          width: 1, "line-color": "#89939c", "line-opacity": 0.16, "curve-style": "haystack", "haystack-radius": 0.5,
          "target-arrow-shape": "triangle", "target-arrow-color": "#999999", "arrow-scale": 0.55,
          "source-arrow-shape": "none", label: "", "font-size": "8px", color: "#444444", "text-background-color": "#f4f4f4",
          "text-background-opacity": 0.94, "text-background-padding": "2px", "text-rotation": "autorotate", "z-index": 1,
        } },
        { selector: "edge:selected", style: { label: "data(type)", width: 2.4, "line-opacity": 0.95, "target-arrow-color": "#555555", color: "#222222", "font-size": "9px", "z-index": 8 } },
        { selector: ".dimmed", style: { opacity: 0.12 } },
        { selector: ".highlighted", style: { opacity: 1, "z-index": 10 } },
        { selector: "node.highlighted", style: { "border-color": "#8bb0d0", "border-width": 4 } },
        { selector: "edge.highlighted", style: { width: 2, "line-opacity": 0.82, "target-arrow-color": "#555555" } },
        { selector: ".search-match", style: { "border-color": "#8bb0d0", "border-width": 4 } },
      ],
      layout: { name: "preset", fit: true, padding: 76 },
    });
    cyRef.current = cy;
    initialPositionsRef.current = new Map(elements
      .filter((element) => element.group === "nodes" && element.data.id && element.position)
      .map((element) => [String(element.data.id), element.position as { x: number; y: number }]));
    cy.nodes('[type = "PortfolioSnapshot"]').style("display", "none");
    cy.fit(cy.elements(":visible"), 76);
    setReady(true);

    cy.on("tap", (event) => {
      if (event.target !== cy) return;
      cy.elements().removeClass("dimmed highlighted");
      cy.nodes().unselect();
      cy.edges().unselect();
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
    });
    cy.on("tap", "node", (event) => {
      const node = event.target;
      const neighborhood = node.closedNeighborhood();
      cy.elements().removeClass("highlighted dimmed").addClass("dimmed");
      neighborhood.removeClass("dimmed").addClass("highlighted");
      node.select();
      setSelectedNodeId(node.id());
      setSelectedEdgeId(null);
    });
    cy.on("tap", "edge", (event) => {
      const edge = event.target;
      cy.elements().removeClass("highlighted dimmed").addClass("dimmed");
      edge.removeClass("dimmed").addClass("highlighted").select();
      edge.source().removeClass("dimmed").addClass("highlighted");
      edge.target().removeClass("dimmed").addClass("highlighted");
      setSelectedEdgeId(edge.id());
      setSelectedNodeId(null);
    });
    cy.on("mouseover", "edge", (event) => { event.target.style({ label: String(event.target.data("type")), "line-opacity": 0.78 }); });
    cy.on("mouseout", "edge", (event) => {
      if (!event.target.selected()) event.target.style({ label: "", "line-opacity": 0.19 });
    });

    if (initialNodeId) {
      const initialNode = cy.getElementById(initialNodeId);
      if (initialNode.length) {
        const type = String(initialNode.data("type"));
        if (type === "PortfolioSnapshot") {
          setSelectedSnapshotDate(String(initialNode.data("snapshotDate")));
        } else {
          setVisibleTypes((current) => new Set(current).add(type));
        }
        cy.elements().removeClass("highlighted dimmed").addClass("dimmed");
        initialNode.closedNeighborhood().removeClass("dimmed").addClass("highlighted");
        initialNode.select();
        setSelectedNodeId(initialNodeId);
        cy.animate({ center: { eles: initialNode }, zoom: 1.2 }, { duration: 0 });
      }
    }

    const resizeObserver = new ResizeObserver(() => {
      cy.resize();
      if (cy.nodes().length && cy.zoom() === 1) cy.fit(cy.elements(":visible"), 76);
    });
    resizeObserver.observe(containerRef.current);
    return () => {
      resizeObserver.disconnect();
      cy.destroy();
      cyRef.current = null;
      setReady(false);
    };
  }, [elements, initialNodeId]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const normalized = query.trim().toLowerCase();
    cy.nodes().removeClass("search-match");
    if (!normalized) return;
    const match = graph.nodes.find((node) => nodeSearchText(node).includes(normalized));
    if (!match) return;
    const target = cy.getElementById(match.id);
    target.addClass("search-match");
  }, [query, graph.nodes]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.nodes().forEach((node) => {
      const type = String(node.data("type"));
      const shouldShow = type === "PortfolioSnapshot"
        ? selectedSnapshotDate !== null && String(node.data("snapshotDate")) === selectedSnapshotDate
        : visibleTypes.has(type);
      node.style("display", shouldShow ? "element" : "none");
    });
    if (selectedSnapshotDate) cy.fit(cy.elements(":visible"), 76);
  }, [visibleTypes, selectedSnapshotDate]);

  const focusNode = (id: string) => {
    const cy = cyRef.current;
    const node = cy?.getElementById(id);
    if (!cy || !node?.length) return;
    if (node.data("type") === "PortfolioSnapshot") {
      setSelectedSnapshotDate(String(node.data("snapshotDate")));
    }
    setVisibleTypes((current) => new Set(current).add(String(node.data("type"))));
    cy.nodes().removeClass("search-match");
    cy.elements().removeClass("highlighted dimmed");
    node.style("display", "element").addClass("search-match");
    cy.animate({ center: { eles: node }, zoom: Math.max(cy.zoom(), 1.2) }, { duration: 420 });
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
  };

  const fitGraph = () => cyRef.current?.animate({ fit: { eles: cyRef.current.elements(":visible"), padding: 80 } }, { duration: 360 });
  const zoomBy = (factor: number) => {
    const cy = cyRef.current;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!cy || !rect) return;
    cy.zoom({ level: cy.zoom() * factor, renderedPosition: { x: rect.width / 2, y: rect.height / 2 } });
  };
  const runLayout = () => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.nodes().positions((node) => initialPositionsRef.current.get(node.id()) ?? node.position());
    cy.fit(cy.elements(":visible"), 76);
  };

  const relatedEdges = selectedNode ? graph.edges.filter((edge) => edge.source === selectedNode.id || edge.target === selectedNode.id) : [];
  const selectedEdgeProperties = selectedEdge?.properties ?? {};

  return (
    <section className="relative flex min-h-0 flex-1 overflow-hidden bg-[#f4f4f4] text-[#252525]">
      <div ref={containerRef} className="absolute inset-0 h-full w-full" style={{ width: "100%", height: "100%" }} aria-label="Interactive full Relate graph" />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center gap-2 p-3">
        <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-2">
          <div className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-[#d6d6d6] bg-white/95 px-2.5 py-1.5 shadow-sm backdrop-blur">
            <Share2 className="size-4 text-[#555555]" />
            <span className="text-sm font-medium">Relate graph</span>
            <span className="text-xs text-[#777777]">{visibleNodeIds.size} of {graph.nodes.length} nodes · {visibleConnectionCount} of {graph.edges.length} connections</span>
          </div>
          <div className="relative w-[min(15rem,24vw)] shrink-0">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#777777]" />
            <input
              aria-label="Search graph"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter" && searchMatches[0]) focusNode(searchMatches[0].id); }}
              placeholder="Find an asset, decision, goal…"
              className="h-9 w-full rounded-lg border border-[#d6d6d6] bg-white/95 pl-9 pr-3 text-sm text-[#252525] outline-none placeholder:text-[#888888] focus:border-[#777777]"
            />
            {query && searchMatches.length ? (
              <div className="absolute left-0 right-0 top-11 z-20 overflow-hidden rounded-lg border border-[#d6d6d6] bg-white shadow-xl">
                {searchMatches.map((node) => (
                  <button key={node.id} type="button" onClick={() => focusNode(node.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-[#f0f0f0]">
                    <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: TYPE_COLORS[node.type] }} />
                    <span className="truncate">{nodeTitle(node)}</span><span className="ml-auto text-xs text-[#777777]">{node.type}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {NODE_TYPES.map((type) => {
              const count = graph.nodes.filter((node) => node.type === type).length;
              if (!count) return null;
              if (type === "PortfolioSnapshot") return (
                <label key={type} className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-[#d6d6d6] bg-white/95 px-2 text-[11px] text-[#252525]">
                  <span className="size-2 rounded-full" style={{ backgroundColor: TYPE_COLORS[type] }} />
                  <span>Snapshots {count}</span>
                  <select
                    aria-label="Show a portfolio snapshot date"
                    value={selectedSnapshotDate ?? ""}
                    onChange={(event) => setSelectedSnapshotDate(event.target.value || null)}
                    className="max-w-32 bg-transparent text-[11px] outline-none"
                  >
                    <option value="">Choose a date</option>
                    {snapshotDates.map((date) => <option key={date} value={date}>{date}</option>)}
                  </select>
                </label>
              );
              const active = visibleTypes.has(type);
              return (
                <button key={type} type="button" aria-pressed={active} onClick={() => setVisibleTypes((current) => {
                  const next = new Set(current);
                  if (next.has(type)) next.delete(type); else next.add(type);
                  return next;
                })} className={cn("inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 text-[11px] transition-opacity", active ? "border-[#d6d6d6] bg-white/95 text-[#252525]" : "border-[#e1e1e1] bg-white/60 text-[#999999]")}>
                  <span className="size-2 rounded-full" style={{ backgroundColor: TYPE_COLORS[type] }} />{type}<span className="text-[#777777]">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pointer-events-auto flex shrink-0 gap-1 rounded-lg border border-[#d6d6d6] bg-white/95 p-1 shadow-sm backdrop-blur">
          <button type="button" title="Fit all visible nodes" onClick={fitGraph} className="grid size-9 place-items-center rounded-md text-[#555555] hover:bg-[#eeeeee]"><Focus className="size-4" /></button>
          <button type="button" title="Rearrange graph" onClick={runLayout} className="grid size-9 place-items-center rounded-md text-[#555555] hover:bg-[#eeeeee]"><Share2 className="size-4" /></button>
          <button type="button" title="Zoom out" onClick={() => zoomBy(1 / 1.25)} className="grid size-9 place-items-center rounded-md text-lg text-[#555555] hover:bg-[#eeeeee]">−</button>
          <button type="button" title="Zoom in" onClick={() => zoomBy(1.25)} className="grid size-9 place-items-center rounded-md text-lg text-[#555555] hover:bg-[#eeeeee]">+</button>
        </div>
      </div>

      {!ready ? <div className="absolute inset-0 grid place-items-center text-sm text-[#777777]">Arranging the Relate graph…</div> : null}

      {selectedNode ? (
        <div className="absolute bottom-4 left-4 z-10 max-h-[42vh] w-[min(28rem,calc(100vw-2rem))] overflow-auto rounded-xl border border-[#d6d6d6] bg-white/95 p-4 shadow-xl backdrop-blur sm:bottom-5 sm:left-5">
          <div className="flex items-start gap-3">
            <span className="mt-1 size-3 shrink-0 rounded-full" style={{ backgroundColor: TYPE_COLORS[selectedNode.type] }} />
            <div className="min-w-0 flex-1">
              <div className="text-xs text-[#777777]">{selectedNode.type}</div>
              <h2 className="mt-0.5 break-words text-sm font-semibold">{nodeTitle(selectedNode)}</h2>
              <p className="mt-1 text-[11px] text-[#777777]">{relatedEdges.length} direct connections · {selectedNode.id}</p>
            </div>
            <button type="button" aria-label="Close node details" onClick={() => { cyRef.current?.elements().removeClass("highlighted dimmed"); cyRef.current?.nodes().unselect(); setSelectedNodeId(null); }} className="rounded-md p-1 text-[#777777] hover:bg-[#eeeeee] hover:text-[#222222]"><X className="size-4" /></button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-[#e5e5e5] pt-3">
            {Object.entries(selectedNode.properties).filter(([, value]) => propertyText(value)).slice(0, 8).map(([key, value]) => (
              <div key={key} className="min-w-0"><div className="text-[10px] uppercase tracking-wide text-[#777777]">{key.replaceAll("_", " ")}</div><div className="truncate text-xs text-[#333333]" title={String(value)}>{String(value)}</div></div>
            ))}
          </div>
          <div className="mt-3 border-t border-[#e5e5e5] pt-2">
            <div className="mb-1.5 text-[10px] uppercase tracking-wide text-[#777777]">Connected directly</div>
            <div className="flex flex-wrap gap-1.5">
              {relatedEdges.slice(0, 10).map((edge, index) => {
                const targetId = edge.source === selectedNode.id ? edge.target : edge.source;
                const target = nodesById.get(targetId);
                if (!target) return null;
                return <button key={`${edge.type}-${targetId}-${index}`} type="button" onClick={() => focusNode(targetId)} title={relationshipLabel(edge)} className="max-w-full truncate rounded-md border border-[#dedede] bg-[#f7f7f7] px-2 py-1 text-[10px] text-[#333333] hover:border-[#aaaaaa] hover:bg-[#eeeeee]"><span className="text-[#777777]">{edge.source === selectedNode.id ? "→" : "←"} {edge.type} · </span>{nodeTitle(target)}</button>;
              })}
              {relatedEdges.length > 10 ? <span className="px-1 py-1 text-[10px] text-[#777777]">+{relatedEdges.length - 10} more</span> : null}
            </div>
          </div>
        </div>
      ) : null}

      {selectedEdge && selectedEdgeId ? (
        <div className="absolute bottom-4 left-4 z-10 w-[min(25rem,calc(100vw-2rem))] rounded-xl border border-[#d6d6d6] bg-white/95 p-4 shadow-xl backdrop-blur sm:bottom-5 sm:left-5">
          <div className="flex items-start gap-3"><div className="min-w-0 flex-1"><div className="text-xs text-[#777777]">Stored Relate relationship</div><h2 className="mt-1 text-sm font-semibold">{selectedEdge.type}</h2><p className="mt-1 break-all text-[11px] text-[#666666]">{selectedEdge.source} → {selectedEdge.target}</p></div><button type="button" aria-label="Close relationship details" onClick={() => { cyRef.current?.edges().unselect(); cyRef.current?.elements().removeClass("highlighted dimmed"); setSelectedEdgeId(null); }} className="rounded-md p-1 text-[#777777] hover:bg-[#eeeeee] hover:text-[#222222]"><X className="size-4" /></button></div>
          {Object.keys(selectedEdgeProperties).length ? <pre className="mt-3 max-h-28 overflow-auto border-t border-[#e5e5e5] pt-3 text-[11px] text-[#444444]">{JSON.stringify(selectedEdgeProperties, null, 2)}</pre> : null}
        </div>
      ) : null}

      <div className="pointer-events-none absolute bottom-4 right-4 z-10 rounded-md border border-[#d6d6d6] bg-white/90 px-2.5 py-1.5 text-[10px] text-[#777777] shadow-sm backdrop-blur">Drag to pan · scroll to zoom · arrows show stored direction</div>
    </section>
  );
}
