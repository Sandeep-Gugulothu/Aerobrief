"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronRight, ListFilter, MoreHorizontal, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SearchInput } from "@/components/ui/custom/search-input";
import { NewAssetDialog } from "@/components/dashboard/assets/new-asset-dialog";

export interface AssetTableItem {
  id: string;
  symbol: string;
  name: string;
  type: string;
  assetClass: string;
  tags: string[];
  goalLabel: string;
  currency: string;
  quantity: number | null;
  unitValue: number | null;
  costBasis: number | null;
  profitLoss: number | null;
  profitLossPercentage: number | null;
  value: number;
}

type SortKey = "name" | "profitLoss" | "profitLossPercentage" | "value";

function formatMoney(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${currency} ${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value)}`;
  }
}

function formatQuantity(value: number | null) {
  return value === null ? "—" : new Intl.NumberFormat("en-IN", { maximumFractionDigits: 8 }).format(value);
}

export function AssetsTable({
  assets,
  goals,
  today,
}: {
  assets: AssetTableItem[];
  goals: Array<{ id: string; title: string }>;
  today: string;
}) {
  const [query, setQuery] = useState("");
  const [assetClass, setAssetClass] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("value");
  const [sortDescending, setSortDescending] = useState(true);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => new Set());

  const classes = useMemo(() => [...new Set(assets.map((asset) => asset.assetClass))].sort((a, b) => a.localeCompare(b)), [assets]);
  const tags = useMemo(() => [...new Set(assets.flatMap((asset) => asset.tags))].sort((a, b) => a.localeCompare(b)), [assets]);
  const filteredAssets = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return assets
      .filter((asset) => assetClass === "all" || asset.assetClass === assetClass)
      .filter((asset) => tagFilter === "all" || asset.tags.includes(tagFilter))
      .filter((asset) => !normalizedQuery || `${asset.name} ${asset.symbol} ${asset.assetClass} ${asset.type} ${asset.tags.join(" ")} ${asset.goalLabel}`.toLocaleLowerCase().includes(normalizedQuery))
      .sort((a, b) => {
        const result = sortKey === "name"
          ? a.name.localeCompare(b.name)
          : sortKey === "value"
            ? a.value - b.value
            : (a[sortKey] ?? Number.NEGATIVE_INFINITY) - (b[sortKey] ?? Number.NEGATIVE_INFINITY);
        return sortDescending ? -result : result;
      });
  }, [assets, assetClass, query, sortDescending, sortKey, tagFilter]);
  const groups = useMemo(() => {
    const grouped = new Map<string, AssetTableItem[]>();
    for (const asset of filteredAssets) {
      const rows = grouped.get(asset.assetClass) ?? [];
      rows.push(asset);
      grouped.set(asset.assetClass, rows);
    }
    return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [filteredAssets]);

  function sortBy(key: SortKey) {
    if (key === sortKey) setSortDescending((current) => !current);
    else {
      setSortKey(key);
      setSortDescending(key !== "name");
    }
  }

  function sortIcon(key: SortKey) {
    if (sortKey !== key) return <ArrowUpDown aria-hidden="true" className="size-3.5" />;
    return sortDescending ? <ArrowDown aria-hidden="true" className="size-3.5" /> : <ArrowUp aria-hidden="true" className="size-3.5" />;
  }

  function resetFilters() {
    setQuery("");
    setAssetClass("all");
    setTagFilter("all");
  }

  function toggleAllGroups(collapse: boolean) {
    setCollapsedGroups(collapse ? new Set(groups.map(([name]) => name)) : new Set());
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput
          id="assets-search"
          name="assets-search"
          aria-label="Search assets"
          autoComplete="off"
          className="w-full sm:max-w-sm"
          placeholder="Search assets…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
          <label className="flex h-9 items-center gap-2 rounded-md border border-input bg-background px-3 text-sm">
            <ListFilter aria-hidden="true" className="size-4 text-muted-foreground" />
            <span className="sr-only">Filter by asset class</span>
            <select aria-label="Filter by asset class" className="max-w-48 bg-transparent outline-none" value={assetClass} onChange={(event) => setAssetClass(event.target.value)}>
              <option value="all">All asset classes</option>
              {classes.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          {tags.length ? (
            <label className="flex h-9 items-center gap-2 rounded-md border border-input bg-background px-3 text-sm">
              <span className="text-muted-foreground">Tag</span>
              <select aria-label="Filter by tag" className="max-w-40 bg-transparent outline-none" value={tagFilter} onChange={(event) => setTagFilter(event.target.value)}>
                <option value="all">All tags</option>
                {tags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
              </select>
            </label>
          ) : null}
          <NewAssetDialog today={today} goals={goals} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" aria-label="Asset table options"><MoreHorizontal /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => toggleAllGroups(false)}><ChevronDown />Expand all classes</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => toggleAllGroups(true)}><ChevronRight />Collapse all classes</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={resetFilters}><RotateCcw />Reset filters</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
        <table className="w-full min-w-[1220px] text-sm">
          <thead>
            <tr className="border-b bg-muted/20 text-left text-muted-foreground">
              <th className="w-10 px-3 py-3" aria-hidden="true" />
              <th className="px-4 py-3 font-medium"><SortButton label="Name" icon={sortIcon("name")} onClick={() => sortBy("name")} /></th>
              <th className="px-4 py-3 text-right font-medium"><SortButton label="Total value" icon={sortIcon("value")} onClick={() => sortBy("value")} /></th>
              <th className="px-4 py-3 font-medium">Tags</th>
              <th className="px-4 py-3 text-center font-medium">Currency</th>
              <th className="px-4 py-3 text-right font-medium">Quantity</th>
              <th className="px-4 py-3 text-right font-medium">Unit value</th>
              <th className="px-4 py-3 text-right font-medium">Cost basis</th>
              <th className="px-4 py-3 text-right font-medium"><SortButton label="P/L" icon={sortIcon("profitLoss")} onClick={() => sortBy("profitLoss")} /></th>
              <th className="px-4 py-3 text-right font-medium"><SortButton label="P/L %" icon={sortIcon("profitLossPercentage")} onClick={() => sortBy("profitLossPercentage")} /></th>
              <th className="px-4 py-3 font-medium">Related goals</th>
            </tr>
          </thead>
          <tbody>
            {groups.map(([group, rows]) => {
              const collapsed = collapsedGroups.has(group);
              return (
                <AssetGroup
                  key={group}
                  group={group}
                  rows={rows}
                  collapsed={collapsed}
                  onToggle={() => setCollapsedGroups((current) => {
                    const next = new Set(current);
                    if (next.has(group)) next.delete(group);
                    else next.add(group);
                    return next;
                  })}
                />
              );
            })}
            {filteredAssets.length === 0 ? (
              <tr><td colSpan={11} className="px-4 py-12 text-center text-muted-foreground">{assets.length ? "No assets match these filters." : "No assets have been recorded in Relate yet. Add your first asset to start tracking it."}</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <p role="status" className="text-right text-sm text-muted-foreground">{filteredAssets.length} of {assets.length} assets</p>
    </div>
  );
}

function SortButton({ label, icon, onClick }: { label: string; icon: ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap hover:text-foreground">{label}{icon}</button>;
}

function AssetGroup({ group, rows, collapsed, onToggle }: { group: string; rows: AssetTableItem[]; collapsed: boolean; onToggle: () => void }) {
  return (
    <>
      <tr className="border-b bg-muted/30">
        <td colSpan={11} className="px-3 py-2.5">
          <button type="button" onClick={onToggle} aria-expanded={!collapsed} className="flex items-center gap-2 font-semibold">
            {collapsed ? <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" /> : <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />}
            {group}
            <span className="rounded-full border bg-background px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">{rows.length}</span>
          </button>
        </td>
      </tr>
      {!collapsed ? rows.map((asset) => (
        <tr key={asset.id} className="border-b last:border-0 hover:bg-muted/10">
          <td className="px-3 py-3" />
          <td className="max-w-64 px-4 py-3">
            <div className="truncate font-medium" title={asset.name}>{asset.name}</div>
            <div className="mt-0.5 text-xs text-muted-foreground">Symbol · {asset.symbol}</div>
          </td>
          <td className="px-4 py-3 text-right font-medium tabular-nums">{formatMoney(asset.value, asset.currency)}</td>
          <td className="px-4 py-3">
            {asset.tags.length ? <div className="flex max-w-48 flex-wrap gap-1">{asset.tags.map((tag) => <span key={tag} className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{tag}</span>)}</div> : <span className="text-muted-foreground">—</span>}
          </td>
          <td className="px-4 py-3 text-center"><span className="rounded-full border bg-background px-2 py-0.5 text-xs">{asset.currency}</span></td>
          <td className="px-4 py-3 text-right tabular-nums">{formatQuantity(asset.quantity)}</td>
          <td className="px-4 py-3 text-right tabular-nums">{asset.unitValue === null ? "—" : formatMoney(asset.unitValue, asset.currency)}</td>
          <td className="px-4 py-3 text-right tabular-nums">{asset.costBasis === null ? "—" : formatMoney(asset.costBasis, asset.currency)}</td>
          <td className={`px-4 py-3 text-right tabular-nums ${asset.profitLoss === null ? "text-muted-foreground" : asset.profitLoss >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
            {asset.profitLoss === null ? "—" : `${asset.profitLoss >= 0 ? "+" : "−"}${formatMoney(Math.abs(asset.profitLoss), asset.currency)}`}
          </td>
          <td className={`px-4 py-3 text-right tabular-nums ${asset.profitLossPercentage === null ? "text-muted-foreground" : asset.profitLossPercentage >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
            {asset.profitLossPercentage === null ? "—" : `${asset.profitLossPercentage >= 0 ? "+" : "−"}${Math.abs(asset.profitLossPercentage).toFixed(2)}%`}
          </td>
          <td className="max-w-56 px-4 py-3 text-muted-foreground">{asset.goalLabel === "No specific goal" ? "—" : asset.goalLabel}</td>
        </tr>
      )) : null}
    </>
  );
}
