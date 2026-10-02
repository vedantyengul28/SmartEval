import React, { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Pagination } from './Pagination';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  align?: 'left' | 'right' | 'center';
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  caption: string;
  onRowClick?: (row: T) => void;
  pageSize?: number;
  empty?: ReactNode;
  className?: string;
}

const alignClass = { left: 'text-left', right: 'text-right', center: 'text-center' };

export function DataTable<T>({ columns, rows, rowKey, caption, onRowClick, pageSize, empty, className }: DataTableProps<T>) {
  const [sort, setSort] = useState<{key: string;dir: 'asc' | 'desc';} | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => setPage(1), [rows.length]);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const column = columns.find((c) => c.key === sort.key);
    if (!column?.sortValue) return rows;
    const getValue = column.sortValue;
    return [...rows].sort((a, b) => {
      const x = getValue(a);
      const y = getValue(b);
      const result = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      return sort.dir === 'asc' ? result : -result;
    });
  }, [rows, sort, columns]);

  const visible = pageSize ? sorted.slice((page - 1) * pageSize, page * pageSize) : sorted;

  const toggleSort = (key: string) => {
    setSort((prev) => prev?.key === key ? prev.dir === 'asc' ? { key, dir: 'desc' } : null : { key, dir: 'asc' });
  };

  if (rows.length === 0 && empty) {
    return <div className={cn('rounded-xl border border-line bg-surface', className)}>{empty}</div>;
  }

  return (
    <div className={cn('overflow-hidden rounded-xl border border-line bg-surface shadow-card', className)}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line bg-canvas/70">
              {columns.map((column) => {
                const active = sort?.key === column.key;
                const SortIcon = !active ? ArrowUpDownIcon : sort?.dir === 'asc' ? ArrowUpIcon : ArrowDownIcon;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={active ? sort?.dir === 'asc' ? 'ascending' : 'descending' : undefined}
                    className={cn('whitespace-nowrap px-5 py-2.5 text-xs font-medium text-ink-muted', alignClass[column.align ?? 'left'], column.className)}>
                    
                    {column.sortValue ?
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className={cn('inline-flex items-center gap-1 rounded transition-colors hover:text-ink', active && 'text-ink')}>
                      
                        {column.header}
                        <SortIcon className="h-3 w-3" aria-hidden="true" />
                      </button> :

                    column.header
                    }
                  </th>);

              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) =>
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={
              onRowClick ?
              (e) => {
                if (e.key === 'Enter') onRowClick(row);
              } :
              undefined
              }
              tabIndex={onRowClick ? 0 : undefined}
              className={cn(
                'border-b border-line transition-colors duration-150 last:border-0',
                onRowClick && 'cursor-pointer hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-none'
              )}>
              
                {columns.map((column) =>
              <td key={column.key} className={cn('px-5 py-3.5 align-middle text-ink-soft', alignClass[column.align ?? 'left'], column.className)}>
                    {column.render(row)}
                  </td>
              )}
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pageSize && rows.length > pageSize && <Pagination page={page} pageSize={pageSize} total={rows.length} onChange={setPage} />}
    </div>);

}