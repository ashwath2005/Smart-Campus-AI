import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import { Button } from './Button';
import { EmptyState, Skeleton } from './States';
import './ui.css';

function renderSafeCell(col, row) {
  const val = col.render ? col.render(row) : row[col.key];
  if (val === null || val === undefined) return '—';
  if (typeof val === 'object' && !React.isValidElement(val)) {
    return JSON.stringify(val);
  }
  return val;
}

export function DataTable({
  columns,
  data = [],
  loading = false,
  pageSize = 10,
  emptyTitle = 'No records found',
  emptyDescription = 'There is no data to display for this view.',
  onRowClick,
}) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(data.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginated = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return data.slice(start, start + pageSize);
  }, [data, safePage, pageSize]);

  if (loading) {
    return (
      <div className="ui-table-wrap" style={{ padding: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} height={36} />
          ))}
        </div>
      </div>
    );
  }

  if (!data.length) {
    return (
      <div className="ui-table-wrap">
        <EmptyState icon={<Inbox size={20} />} title={emptyTitle} description={emptyDescription} />
      </div>
    );
  }

  return (
    <div className="ui-table-wrap">
      {/* Desktop & Tablet Table */}
      <table className="ui-table ui-table--desktop">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key || col.header} style={col.style}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {paginated.map((row, idx) => (
            <tr
              key={row.id || idx}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              style={onRowClick ? { cursor: 'pointer' } : undefined}
            >
              {columns.map((col) => (
                <td key={col.key || col.header} style={col.cellStyle}>
                  {renderSafeCell(col, row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile Native Card-List */}
      <div className="ui-mobile-list" role="list">
        {paginated.map((row, idx) => (
          <div
            key={row.id || idx}
            role="listitem"
            className={`ui-mobile-card ${onRowClick ? 'ui-mobile-card--interactive' : ''}`}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
          >
            {columns.map((col) => (
              <div key={col.key || col.header} className="ui-mobile-row">
                <span className="ui-mobile-label">{col.header}</span>
                <div className="ui-mobile-value">
                  {renderSafeCell(col, row)}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      {data.length > pageSize && (
        <div className="ui-table-pagination">
          <span>
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, data.length)} of{' '}
            {data.length}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <Button
              variant="outline"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              icon={<ChevronLeft size={14} />}
            >
              Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next <ChevronRight size={14} />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DataTable;
