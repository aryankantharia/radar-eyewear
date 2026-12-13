import { useEffect, useState, useCallback } from 'react';
import {
  DatabaseIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  TableIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SearchIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  KeyIcon,
  PencilIcon,
  CheckIcon,
  XIcon,
  EyeIcon,
  LayersIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../utils/transport';

interface DbColumnMeta {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey: boolean;
  editable: boolean;
}

interface DbTableSummary {
  name: string;
  rowCount: number;
  columns: string[];
  editable: boolean;
  columnMeta: DbColumnMeta[];
}

interface DbTableRows {
  dialect: string;
  table: string;
  primaryKey: string | null;
  editable: boolean;
  columns: string[];
  columnMeta: DbColumnMeta[];
  rows: Record<string, unknown>[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function shortSqlType(raw: string): string {
  const upper = raw.toUpperCase();
  if (upper.includes('VARCHAR') || upper.includes('TEXT') || upper.includes('CHAR')) return 'String';
  if (upper.includes('INT')) return 'Int';
  if (upper.includes('BOOL')) return 'Boolean';
  if (upper.includes('FLOAT') || upper.includes('NUMERIC') || upper.includes('REAL')) return 'Float';
  if (upper.includes('DATE') || upper.includes('TIME')) return 'DateTime';
  if (upper.includes('JSON')) return 'Json';
  return raw;
}

export function LiveDbPanel() {
  const [dialect, setDialect] = useState<string>('sqlite');
  const [tables, setTables] = useState<DbTableSummary[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>('products');
  const [tableData, setTableData] = useState<DbTableRows | null>(null);
  const [viewMode, setViewMode] = useState<'data' | 'schema'>('data');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState<string | undefined>(undefined);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [loadingTables, setLoadingTables] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);

  // Inline cell editing state
  const [editingCell, setEditingCell] = useState<{ rowId: string; col: string } | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [savingCell, setSavingCell] = useState(false);

  // Row inspector modal state
  const [inspectedRow, setInspectedRow] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadTables = useCallback(async () => {
    setLoadingTables(true);
    try {
      const res = await api.adminDbTables();
      setDialect(res.dialect);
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

  const loadRows = useCallback(async (tbl: string, pg: number, qStr: string, sBy?: string, sDir: 'asc' | 'desc' = 'asc') => {
    if (!tbl) return;
    setLoadingRows(true);
    try {
      const res = await api.adminDbTableRows(tbl, pg, 25, {
        q: qStr || undefined,
        sortBy: sBy,
        sortDir: sDir,
      });
      setDialect(res.dialect);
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
      loadRows(selectedTable, page, debouncedSearch, sortBy, sortDir);
    }
  }, [selectedTable, page, debouncedSearch, sortBy, sortDir, loadRows]);

  const handleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
    setPage(1);
  };

  const startEdit = (rowId: string, col: string, currentVal: unknown) => {
    setEditingCell({ rowId, col });
    setEditValue(currentVal === null || currentVal === undefined ? '' : String(currentVal));
  };

  const saveEdit = async (colMeta?: DbColumnMeta) => {
    if (!editingCell || !tableData) return;
    setSavingCell(true);
    try {
      let parsed: unknown = editValue;
      if (editValue === '' && colMeta?.nullable) {
        parsed = null;
      } else if (colMeta && shortSqlType(colMeta.type) === 'Int') {
        const n = Number(editValue);
        if (!Number.isInteger(n)) throw new Error(`${editingCell.col} must be an integer`);
        parsed = n;
      } else if (colMeta && shortSqlType(colMeta.type) === 'Boolean') {
        if (editValue.toLowerCase() === 'true' || editValue === '1') parsed = true;
        else if (editValue.toLowerCase() === 'false' || editValue === '0') parsed = false;
        else throw new Error(`${editingCell.col} must be true or false`);
      }

      await api.adminDbUpdateRow(tableData.table, editingCell.rowId, { [editingCell.col]: parsed });
      toast.success(`Updated ${tableData.table}.${editingCell.col}`);
      setEditingCell(null);
      await loadRows(selectedTable, page, debouncedSearch, sortBy, sortDir);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update cell');
    } finally {
      setSavingCell(false);
    }
  };

  const isPostgres = dialect.toLowerCase().includes('postgres');
  const activeSummary = tables.find((t) => t.name === selectedTable);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
      {/* Prisma Studio-style Top Studio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-[#111827] px-4 py-3 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400">
            <DatabaseIcon className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold tracking-tight">Radar Database Studio</h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  isPostgres
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${isPostgres ? 'bg-sky-400' : 'bg-amber-400'}`} />
                {isPostgres ? 'PostgreSQL' : 'SQLite'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Prisma Studio-style live model browser • Secrets redacted
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg bg-slate-800 p-0.5 text-xs">
            <button
              onClick={() => setViewMode('data')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors ${
                viewMode === 'data' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" />
              Data
            </button>
            <button
              onClick={() => setViewMode('schema')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors ${
                viewMode === 'schema' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayersIcon className="h-3.5 w-3.5" />
              Schema
            </button>
          </div>

          <button
            onClick={() => {
              loadTables();
              loadRows(selectedTable, page, debouncedSearch, sortBy, sortDir);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700"
          >
            <RefreshCwIcon className={`h-3.5 w-3.5 ${loadingTables || loadingRows ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Main Split: Models Sidebar + Data Grid */}
      <div className="grid min-h-[540px] lg:grid-cols-[230px_1fr]">
        {/* Left Models Sidebar */}
        <aside className="border-b border-line bg-paper/50 p-3 lg:border-b-0 lg:border-r">
          <div className="mb-2 flex items-center justify-between px-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500">Models</span>
            <span className="text-[11px] text-ink-400">{tables.length}</span>
          </div>
          <div className="space-y-1">
            {tables.map((t) => {
              const active = t.name === selectedTable;
              return (
                <button
                  key={t.name}
                  onClick={() => {
                    setSelectedTable(t.name);
                    setPage(1);
                    setSearch('');
                    setSortBy(undefined);
                    setEditingCell(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-all ${
                    active
                      ? 'bg-emerald-500/15 font-semibold text-emerald-900 ring-1 ring-emerald-500/30'
                      : 'text-ink-600 hover:bg-surface hover:text-ink'
                  }`}
                >
                  <span className="flex items-center gap-2 font-mono">
                    <TableIcon className={`h-3.5 w-3.5 ${active ? 'text-emerald-600' : 'text-ink-400'}`} />
                    {t.name}
                  </span>
                  <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-500 ring-1 ring-line">
                    {t.rowCount}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 rounded-xl border border-line bg-surface p-2.5 text-[11px] text-ink-500">
            <div className="flex items-center gap-1.5 font-semibold text-ink-700">
              <ShieldCheckIcon className="h-3.5 w-3.5 text-emerald-600" />
              Studio Guardrails
            </div>
            <p className="mt-1 leading-relaxed">
              Double-click editable cells in <span className="font-mono">products</span>, <span className="font-mono">variants</span>, or <span className="font-mono">orders</span> to update live.
            </p>
          </div>
        </aside>

        {/* Right Workspace */}
        <div className="flex min-w-0 flex-col bg-surface">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-ink">{selectedTable}</span>
              <span className="rounded-md bg-paper px-2 py-0.5 text-[11px] font-medium text-ink-600">
                {tableData?.total ?? activeSummary?.rowCount ?? 0} records
              </span>
              {tableData?.editable ? (
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  Editable
                </span>
              ) : (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                  Read-only
                </span>
              )}
            </div>

            {viewMode === 'data' && (
              <div className="relative w-full sm:w-64">
                <SearchIcon className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Filter ${selectedTable} across all columns...`}
                  className="w-full rounded-lg border border-line bg-paper/60 py-1.5 pl-8 pr-3 text-xs text-ink outline-none focus:border-emerald-600"
                />
              </div>
            )}
          </div>

          {/* Data View vs Schema View */}
          {viewMode === 'schema' ? (
            <div className="overflow-x-auto p-4">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line bg-paper/60 text-[11px] font-semibold text-ink-600">
                  <tr>
                    <th className="px-4 py-2.5">Column</th>
                    <th className="px-4 py-2.5">Prisma / SQL Type</th>
                    <th className="px-4 py-2.5">Nullable</th>
                    <th className="px-4 py-2.5">Attributes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {(tableData?.columnMeta || activeSummary?.columnMeta || []).map((col) => (
                    <tr key={col.name} className="hover:bg-paper/40">
                      <td className="px-4 py-2.5 font-mono font-semibold text-ink">{col.name}</td>
                      <td className="px-4 py-2.5">
                        <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-medium text-indigo-700">
                          {shortSqlType(col.type)}
                        </span>
                        <span className="ml-2 font-mono text-[10px] text-ink-400">{col.type}</span>
                      </td>
                      <td className="px-4 py-2.5 text-ink-600">{col.nullable ? 'Yes' : 'Required'}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          {col.primaryKey && (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                              <KeyIcon className="h-3 w-3" /> @id
                            </span>
                          )}
                          {col.editable && (
                            <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                              editable
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10 border-b border-line bg-paper/80 text-[11px] font-semibold text-ink-700 backdrop-blur-sm">
                    <tr>
                      <th className="w-10 border-r border-line/60 px-2.5 py-2 text-center text-ink-400">#</th>
                      {(tableData?.columnMeta || []).map((col) => {
                        const isSorted = sortBy === col.name;
                        return (
                          <th
                            key={col.name}
                            onClick={() => handleSort(col.name)}
                            className="cursor-pointer select-none whitespace-nowrap border-r border-line/60 px-3 py-2 transition-colors hover:bg-paper"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1 font-mono">
                                {col.primaryKey && <KeyIcon className="h-3 w-3 text-amber-500" />}
                                {col.name}
                              </span>
                              <span className="flex items-center gap-1">
                                <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[9px] font-normal text-ink-500 ring-1 ring-line/80">
                                  {shortSqlType(col.type)}
                                </span>
                                {isSorted && (sortDir === 'asc' ? <ArrowUpIcon className="h-3 w-3 text-emerald-600" /> : <ArrowDownIcon className="h-3 w-3 text-emerald-600" />)}
                              </span>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {loadingRows && !tableData ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-12 text-center text-ink-500">
                          Loading records...
                        </td>
                      </tr>
                    ) : !tableData || tableData.rows.length === 0 ? (
                      <tr>
                        <td colSpan={(tableData?.columns.length || 3) + 1} className="px-4 py-12 text-center text-ink-500">
                          No matching records found.
                        </td>
                      </tr>
                    ) : (
                      tableData.rows.map((row, idx) => {
                        const pkName = tableData.primaryKey || 'id';
                        const rowId = String(row[pkName] ?? idx);
                        return (
                          <tr key={rowId} className="group hover:bg-emerald-50/30">
                            <td className="border-r border-line/50 px-2.5 py-2 text-center">
                              <button
                                onClick={() => setInspectedRow(row)}
                                title="Inspect full record"
                                className="inline-flex h-5 w-5 items-center justify-center rounded text-ink-400 hover:bg-paper hover:text-ink"
                              >
                                <EyeIcon className="h-3.5 w-3.5" />
                              </button>
                            </td>
                            {tableData.columnMeta.map((colMeta) => {
                              const col = colMeta.name;
                              const val = row[col];
                              const isEditing = editingCell?.rowId === rowId && editingCell?.col === col;

                              if (isEditing) {
                                return (
                                  <td key={col} className="border-r border-line/50 bg-emerald-50/70 px-2 py-1">
                                    <div className="flex items-center gap-1">
                                      <input
                                        autoFocus
                                        value={editValue}
                                        onChange={(e) => setEditValue(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') saveEdit(colMeta);
                                          if (e.key === 'Escape') setEditingCell(null);
                                        }}
                                        className="w-full min-w-[120px] rounded border border-emerald-500 bg-white px-2 py-1 font-mono text-xs text-ink outline-none"
                                      />
                                      <button
                                        disabled={savingCell}
                                        onClick={() => saveEdit(colMeta)}
                                        className="rounded bg-emerald-600 p-1 text-white hover:bg-emerald-700"
                                      >
                                        <CheckIcon className="h-3 w-3" />
                                      </button>
                                      <button
                                        onClick={() => setEditingCell(null)}
                                        className="rounded bg-slate-200 p-1 text-ink-600 hover:bg-slate-300"
                                      >
                                        <XIcon className="h-3 w-3" />
                                      </button>
                                    </div>
                                  </td>
                                );
                              }

                              const display = val === null || val === undefined ? 'null' : String(val);
                              return (
                                <td
                                  key={col}
                                  onDoubleClick={() => {
                                    if (colMeta.editable) startEdit(rowId, col, val);
                                  }}
                                  title={colMeta.editable ? `${display} (double-click to edit)` : display}
                                  className={`max-w-[240px] border-r border-line/50 px-3 py-2 font-mono text-[11px] ${
                                    colMeta.editable ? 'cursor-text hover:bg-emerald-50/50' : ''
                                  } ${val === null || val === undefined ? 'italic text-ink-400' : 'text-ink-800'}`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="truncate">{display}</span>
                                    {colMeta.editable && (
                                      <button
                                        onClick={() => startEdit(rowId, col, val)}
                                        className="hidden shrink-0 rounded p-0.5 text-ink-400 hover:text-emerald-700 group-hover:inline-flex"
                                      >
                                        <PencilIcon className="h-3 w-3" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              {tableData && (
                <div className="flex items-center justify-between border-t border-line bg-paper/40 px-4 py-2.5 text-xs text-ink-600">
                  <span>
                    Page <strong className="text-ink">{tableData.page}</strong> of{' '}
                    <strong className="text-ink">{tableData.totalPages}</strong> ({tableData.total} total)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 font-medium text-ink disabled:opacity-40"
                    >
                      <ChevronLeftIcon className="h-3.5 w-3.5" />
                      Prev
                    </button>
                    <button
                      disabled={page >= tableData.totalPages}
                      onClick={() => setPage((p) => Math.min(tableData.totalPages, p + 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 font-medium text-ink disabled:opacity-40"
                    >
                      Next
                      <ChevronRightIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Record JSON Inspector Modal */}
      {inspectedRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setInspectedRow(null)}
        >
          <div
            className="max-h-[80vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-surface shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line bg-paper px-4 py-3">
              <span className="font-mono text-xs font-bold text-ink">
                {selectedTable} • Record Inspector
              </span>
              <button
                onClick={() => setInspectedRow(null)}
                className="rounded-lg p-1 text-ink-500 hover:bg-surface hover:text-ink"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>
            <pre className="max-h-[65vh] overflow-auto bg-[#0f172a] p-4 font-mono text-xs text-emerald-300">
              {JSON.stringify(inspectedRow, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
