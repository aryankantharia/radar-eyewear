import { useEffect, useState, useCallback } from 'react';
import {
  DatabaseIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  TableIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SearchIcon
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../utils/transport';

interface DbTableSummary {
  name: string;
  rowCount: number;
  columns: string[];
}

interface DbTableRows {
  table: string;
  columns: string[];
  rows: Record<string, unknown>[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function LiveDbPanel() {
  const [tables, setTables] = useState<DbTableSummary[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>('products');
  const [tableData, setTableData] = useState<DbTableRows | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loadingTables, setLoadingTables] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);

  const loadTables = useCallback(async () => {
    setLoadingTables(true);
    try {
      const res = await api.adminDbTables();
      setTables(res.tables);
      if (res.tables.length > 0 && !res.tables.some((t) => t.name === selectedTable)) {
        setSelectedTable(res.tables[0].name);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load database tables');
    } finally {
      setLoadingTables(false);
    }
  }, [selectedTable]);

  const loadRows = useCallback(async (tbl: string, pg: number) => {
    if (!tbl) return;
    setLoadingRows(true);
    try {
      const res = await api.adminDbTableRows(tbl, pg, 25);
      setTableData(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to query ${tbl}`);
    } finally {
      setLoadingRows(false);
    }
  }, []);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  useEffect(() => {
    if (selectedTable) {
      loadRows(selectedTable, page);
    }
  }, [selectedTable, page, loadRows]);

  const handleSelectTable = (name: string) => {
    setSelectedTable(name);
    setPage(1);
    setSearch('');
  };

  const filteredRows = (tableData?.rows || []).filter((row) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return Object.values(row).some((val) => String(val ?? '').toLowerCase().includes(q));
  });

  const formatCell = (val: unknown) => {
    if (val === null || val === undefined) return <span className="text-ink-300 italic">NULL</span>;
    if (typeof val === 'boolean') {
      return (
        <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${val ? 'bg-primary-100 text-primary-800' : 'bg-surface-100 text-ink-500'}`}>
          {val ? 'true' : 'false'}
        </span>
      );
    }
    const str = String(val);
    if (str.length > 64) {
      return <span title={str}>{str.slice(0, 61)}…</span>;
    }
    return str;
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Sidebar: Tables */}
      <div className="lg:col-span-3 space-y-4">
        <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <DatabaseIcon className="h-4 w-4 text-primary-700" />
              <h3 className="font-display text-sm font-bold text-ink">SQLite Tables</h3>
            </div>
            <button
              onClick={() => {
                loadTables();
                loadRows(selectedTable, page);
              }}
              className="rounded-full p-1.5 text-ink-500 hover:bg-paper hover:text-ink"
              title="Refresh live data"
            >
              <RefreshCwIcon className={`h-3.5 w-3.5 ${(loadingTables || loadingRows) ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="mt-3 space-y-1.5">
            {tables.map((t) => {
              const active = t.name === selectedTable;
              return (
                <button
                  key={t.name}
                  onClick={() => handleSelectTable(t.name)}
                  className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-xs font-medium transition-all ${
                    active
                      ? 'bg-primary-600 text-white shadow-xs'
                      : 'text-ink-700 hover:bg-paper'
                  }`}
                >
                  <span className="flex items-center gap-2 font-mono">
                    <TableIcon className="h-3.5 w-3.5 opacity-80" />
                    <span>{t.name}</span>
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-white/20 text-white' : 'bg-surface-100 text-ink-600'
                    }`}
                  >
                    {t.rowCount}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-line bg-paper/70 p-3 text-[11px] text-ink-600">
            <ShieldCheckIcon className="h-4 w-4 shrink-0 text-primary-700 mt-0.5" />
            <span>
              Live read-only view. Password hashes and session token hashes are automatically redacted.
            </span>
          </div>
        </div>
      </div>

      {/* Main Table Grid */}
      <div className="lg:col-span-9">
        <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
          {/* Toolbar */}
          <div className="flex flex-col gap-3 border-b border-line bg-paper/60 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-mono text-sm font-bold text-ink">{selectedTable}</h3>
                <span className="rounded-full bg-primary-100 px-2 py-0.5 text-[10px] font-bold text-primary-800">
                  {tableData?.total ?? 0} rows
                </span>
              </div>
              <p className="text-[11px] text-ink-500">
                {tableData?.columns.length ?? 0} visible columns • Page {tableData?.page ?? 1} of {tableData?.totalPages ?? 1}
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter rows on page..."
                className="w-full rounded-full border border-line bg-surface py-1.5 pl-8 pr-3 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary-500/30"
              />
            </div>
          </div>

          {/* Data Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-paper/40 text-[11px] font-semibold text-ink-600">
                <tr>
                  {(tableData?.columns || []).map((col) => (
                    <th key={col} className="whitespace-nowrap px-4 py-2.5 font-mono">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {loadingRows && !tableData ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-ink-500">
                      Loading live rows...
                    </td>
                  </tr>
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={tableData?.columns.length || 4} className="px-4 py-10 text-center text-ink-500">
                      No rows found.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-paper/40 transition-colors">
                      {(tableData?.columns || []).map((col) => (
                        <td key={col} className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-ink">
                          {formatCell(row[col])}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {tableData && tableData.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-line bg-paper/40 px-5 py-3 text-xs">
              <span className="text-ink-500">
                Showing page {tableData.page} of {tableData.totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink disabled:opacity-40"
                >
                  <ChevronLeftIcon className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  disabled={page >= tableData.totalPages}
                  onClick={() => setPage((p) => Math.min(tableData.totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRightIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
