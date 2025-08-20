import React, { memo, useCallback, useMemo } from 'react';
import { useVirtual } from '@tanstack/react-virtual';
import { 
  ChevronLeft, 
  ChevronRight, 
  ChevronsLeft, 
  ChevronsRight,
  Loader2 
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

/**
 * Optimized DataTable with virtualization and memoization
 */
export const OptimizedDataTable = memo(({
  data = [],
  columns = [],
  pagination,
  onPageChange,
  onPageSizeChange,
  onSearch,
  searchValue = '',
  isLoading = false,
  isFetching = false,
  enableVirtualization = true,
  rowHeight = 60,
  containerHeight = 600,
  renderRow,
  emptyMessage = 'No data found',
}) => {
  // Virtual scrolling setup
  const parentRef = React.useRef();
  
  const rowVirtualizer = useVirtual({
    size: data.length,
    parentRef,
    estimateSize: useCallback(() => rowHeight, [rowHeight]),
    overscan: 5,
  });

  // Memoized row renderer
  const renderTableRow = useCallback((item, index) => {
    if (renderRow) {
      return renderRow(item, index);
    }

    return (
      <tr key={item.id || index} className="border-b hover:bg-gray-50 transition-colors">
        {columns.map((column) => (
          <td key={column.key} className="px-4 py-3">
            {column.render ? column.render(item) : item[column.key]}
          </td>
        ))}
      </tr>
    );
  }, [columns, renderRow]);

  // Virtualized rows
  const virtualRows = useMemo(() => {
    if (!enableVirtualization || data.length < 50) {
      return data.map((item, index) => renderTableRow(item, index));
    }

    return rowVirtualizer.virtualItems.map((virtualRow) => {
      const item = data[virtualRow.index];
      return (
        <tr
          key={virtualRow.index}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: `${virtualRow.size}px`,
            transform: `translateY(${virtualRow.start}px)`,
          }}
          className="border-b hover:bg-gray-50 transition-colors"
        >
          {columns.map((column) => (
            <td key={column.key} className="px-4 py-3">
              {column.render ? column.render(item) : item[column.key]}
            </td>
          ))}
        </tr>
      );
    });
  }, [data, columns, enableVirtualization, rowVirtualizer.virtualItems, renderTableRow]);

  // Pagination controls
  const paginationControls = useMemo(() => {
    if (!pagination) return null;

    const { page, totalPages, hasNextPage, hasPreviousPage, pageSize } = pagination;

    return (
      <div className="flex items-center justify-between px-4 py-3 bg-white border-t">
        <div className="flex items-center space-x-2">
          <span className="text-sm text-gray-700">
            Rows per page:
          </span>
          <Select value={pageSize.toString()} onValueChange={onPageSizeChange}>
            <SelectTrigger className="w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[10, 20, 50, 100].map((size) => (
                <SelectItem key={size} value={size.toString()}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(1)}
            disabled={!hasPreviousPage}
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page - 1)}
            disabled={!hasPreviousPage}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          
          <span className="text-sm text-gray-700">
            Page {page} of {totalPages}
          </span>
          
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page + 1)}
            disabled={!hasNextPage}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(totalPages)}
            disabled={!hasNextPage}
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }, [pagination, onPageChange, onPageSizeChange]);

  // Search input
  const searchInput = useMemo(() => {
    if (!onSearch) return null;

    return (
      <div className="p-4">
        <Input
          type="search"
          placeholder="Search..."
          value={searchValue}
          onChange={(e) => onSearch(e.target.value)}
          className="max-w-sm"
        />
      </div>
    );
  }, [searchValue, onSearch]);

  // Loading overlay
  const loadingOverlay = useMemo(() => {
    if (!isFetching) return null;

    return (
      <div className="absolute inset-0 bg-white/50 flex items-center justify-center z-10">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }, [isFetching]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="relative bg-white rounded-lg shadow">
      {searchInput}
      
      <div className="overflow-hidden">
        {enableVirtualization && data.length >= 50 ? (
          <div
            ref={parentRef}
            className="overflow-auto"
            style={{ height: containerHeight }}
          >
            <table className="min-w-full">
              <thead className="bg-gray-50 sticky top-0 z-10">
                <tr>
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                    >
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="relative" style={{ height: rowVirtualizer.totalSize }}>
                {virtualRows}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                    >
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {data.length === 0 ? (
                  <tr>
                    <td
                      colSpan={columns.length}
                      className="px-4 py-8 text-center text-gray-500"
                    >
                      {emptyMessage}
                    </td>
                  </tr>
                ) : (
                  virtualRows
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {paginationControls}
      {loadingOverlay}
    </div>
  );
}, (prevProps, nextProps) => {
  // Custom comparison for better memoization
  return (
    prevProps.data === nextProps.data &&
    prevProps.pagination?.page === nextProps.pagination?.page &&
    prevProps.isLoading === nextProps.isLoading &&
    prevProps.isFetching === nextProps.isFetching &&
    prevProps.searchValue === nextProps.searchValue
  );
});

OptimizedDataTable.displayName = 'OptimizedDataTable';

/**
 * Memoized table cell components
 */
export const TableCell = memo(({ children, className = '' }) => (
  <td className={`px-4 py-3 ${className}`}>{children}</td>
));

TableCell.displayName = 'TableCell';

export const StatusBadge = memo(({ status, statusColors = {} }) => {
  const color = statusColors[status] || 'gray';
  
  return (
    <span className={`px-2 py-1 text-xs rounded-full bg-${color}-100 text-${color}-800`}>
      {status}
    </span>
  );
});

StatusBadge.displayName = 'StatusBadge';