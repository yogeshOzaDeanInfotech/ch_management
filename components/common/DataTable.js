import React, { useState, useMemo } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import {
  Edit,
  Trash2,
  Plus,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Filter,
  Download,
  RefreshCw,
} from 'lucide-react';

export default function DataTable({
  title,
  description,
  data = [],
  columns = [],
  onEdit,
  onDelete,
  onAdd,
  onBulkAdd,
  onRefresh,
  onExport,
  onRowClick,
  // new optional server pagination/search props
  pagination,
  onPageChange,
  onPageSizeChange,
  onSearchChange,
  actions = true,
  searchable = true,
  sortable = true,
  paginated = true,
  pageSize = 10,
  loading = false,
  emptyMessage = 'No data available',
  className = '',
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState({
    key: null,
    direction: 'asc',
  });
  const [currentPage, setCurrentPage] = useState(1);

  const pageSizeDerived = pagination?.itemsPerPage || pageSize;
  const isServerPaginated = Boolean(pagination) && typeof onPageChange === 'function';
  const effectiveCurrentPage = isServerPaginated ? (pagination.currentPage || 1) : currentPage;

  // Filter data based on search term (only client-side when no handler provided)
  const filteredData = useMemo(() => {
    if (typeof onSearchChange === 'function') return data;
    if (!searchTerm) return data;

    return data.filter(item =>
      columns.some(column => {
        const value = item[column.key];
        if (value === null || value === undefined) return false;
        return value.toString().toLowerCase().includes(searchTerm.toLowerCase());
      })
    );
  }, [data, searchTerm, columns, onSearchChange]);

  // Sort data
  const sortedData = useMemo(() => {
    if (!sortConfig.key) return filteredData;

    return [...filteredData].sort((a, b) => {
      const aValue = a[sortConfig.key];
      const bValue = b[sortConfig.key];

      if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredData, sortConfig]);

  // Paginate data (client-side only)
  const paginatedData = useMemo(() => {
    if (!paginated) return sortedData;
    if (isServerPaginated) return sortedData;

    const startIndex = (effectiveCurrentPage - 1) * pageSizeDerived;
    return sortedData.slice(startIndex, startIndex + pageSizeDerived);
  }, [sortedData, effectiveCurrentPage, pageSizeDerived, paginated, isServerPaginated]);

  // Calculate pagination info
  const totalPages = isServerPaginated
    ? pagination.totalPages || 1
    : Math.ceil(sortedData.length / pageSizeDerived);
  const startIndex = isServerPaginated
    ? (effectiveCurrentPage - 1) * pageSizeDerived + 1
    : (effectiveCurrentPage - 1) * pageSizeDerived + 1;
  const endIndex = isServerPaginated
    ? Math.min(effectiveCurrentPage * pageSizeDerived, pagination.totalItems || 0)
    : Math.min(effectiveCurrentPage * pageSizeDerived, sortedData.length);

  const handleSort = key => {
    if (!sortable) return;

    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const getSortIcon = key => {
    if (!sortable) return <ArrowUpDown className="h-4 w-4 opacity-50" />;

    if (sortConfig.key !== key) {
      return <ArrowUpDown className="h-4 w-4 opacity-50" />;
    }

    return sortConfig.direction === 'asc' ? (
      <ArrowUp className="h-4 w-4 text-blue-600" />
    ) : (
      <ArrowDown className="h-4 w-4 text-blue-600" />
    );
  };

  const handlePageChangeInternal = page => {
    if (isServerPaginated) {
      onPageChange?.(page);
    } else {
      setCurrentPage(page);
    }
  };

  const handlePageSizeChangeInternal = e => {
    const newSize = parseInt(e.target.value, 10) || pageSizeDerived;
    if (isServerPaginated) {
      onPageSizeChange?.(newSize);
    } else {
      setCurrentPage(1);
    }
  };

  const getPaginationButtons = () => {
    const buttons = [];
    const maxButtons = 5;

    let startPage = Math.max(1, effectiveCurrentPage - Math.floor(maxButtons / 2));
    let endPage = Math.min(totalPages, startPage + maxButtons - 1);

    if (endPage - startPage + 1 < maxButtons) {
      startPage = Math.max(1, endPage - maxButtons + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      buttons.push(
        <Button
          key={i}
          variant={effectiveCurrentPage === i ? 'default' : 'outline'}
          size="sm"
          onClick={() => handlePageChangeInternal(i)}
          className={`min-w-[40px] transition-all duration-200 ${
            effectiveCurrentPage === i
              ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-md'
              : 'hover:bg-gray-100'
          }`}
        >
          {i}
        </Button>
      );
    }

    return buttons;
  };

  if (loading) {
    return (
      <Card className={`animate-pulse ${className}`}>
        <CardHeader>
          <div className="h-6 bg-gray-200 rounded w-1/4 mb-2"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="h-10 bg-gray-200 rounded"></div>
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-12 bg-gray-100 rounded"></div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`shadow-lg border-0 bg-white/80 backdrop-blur-sm ${className}`}>
      <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-blue-100">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex-1">
            <CardTitle className="text-2xl font-bold text-gray-800 flex items-center gap-2">
              {title}
              <div className="h-2 w-2 bg-blue-500 rounded-full animate-pulse"></div>
            </CardTitle>
            {description && (
              <CardDescription className="text-gray-600 mt-1">{description}</CardDescription>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onRefresh && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRefresh}
                className="hover:bg-blue-50 transition-colors duration-200"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            )}

            {onExport && (
              <Button
                variant="outline"
                size="sm"
                onClick={onExport}
                className="border-orange-300 text-orange-700 hover:bg-orange-50 hover:border-orange-400 transition-colors duration-200"
              >
                <Download className="h-4 w-4 mr-2" />
                Export All
              </Button>
            )}

            {onBulkAdd && (
              <Button
                variant="outline"
                size="sm"
                onClick={onBulkAdd}
                className="border-green-300 text-green-700 hover:bg-green-50 hover:border-green-400 transition-colors duration-200"
              >
                <Plus className="h-4 w-4 mr-2" />
                Bulk Add
              </Button>
            )}

            {onAdd && (
              <Button
                onClick={onAdd}
                className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add New
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6">
        {/* Search and Filters */}
        {searchable && (
          <div className="mb-6 flex flex-col sm:flex-row gap-4 items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search..."
                value={searchTerm}
                onChange={e => {
                  setSearchTerm(e.target.value);
                  if (typeof onSearchChange === 'function') onSearchChange(e.target.value);
                }}
                className="pl-10 pr-4 py-2 border-2 border-gray-200 focus:border-blue-500 transition-colors duration-200 rounded-lg"
              />
            </div>

            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Filter className="h-4 w-4" />
              <span>
                {filteredData.length} of {data.length} items
              </span>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="rounded-lg border border-gray-200 overflow-hidden shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-gradient-to-r from-gray-50 to-gray-100 hover:from-gray-100 hover:to-gray-200 transition-colors duration-200">
                {columns.map((column, index) => (
                  <TableHead
                    key={index}
                    className={`font-semibold text-gray-700 ${
                      sortable && column.sortable !== false
                        ? 'cursor-pointer hover:bg-gray-200 transition-colors duration-200'
                        : ''
                    }`}
                    onClick={() => column.sortable !== false && handleSort(column.key)}
                  >
                    <div className="flex items-center gap-2">
                      {column.header}
                      {sortable && column.sortable !== false && getSortIcon(column.key)}
                    </div>
                  </TableHead>
                ))}
                {actions && <TableHead className="font-semibold text-gray-700">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {(isServerPaginated ? data : paginatedData).length > 0 ? (
                (isServerPaginated ? data : paginatedData).map((item, index) => (
                  <TableRow
                    key={index}
                    className={`hover:bg-blue-50/50 transition-colors duration-200 border-b border-gray-100 ${
                      onRowClick ? 'cursor-pointer' : ''
                    }`}
                    onClick={() => onRowClick && onRowClick(item)}
                  >
                    {columns.map((column, colIndex) => (
                      <TableCell key={colIndex} className="py-4 text-gray-700">
                        {column.render ? column.render(item) : item[column.key]}
                      </TableCell>
                    ))}
                    {actions && (
                      <TableCell className="py-4">
                        <div className="flex gap-2">
                          {onEdit && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEdit(item);
                              }}
                              className="hover:bg-blue-50 hover:border-blue-300 transition-all duration-200 transform hover:scale-105"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                          )}
                          {onDelete && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDelete(item);
                              }}
                              className="hover:bg-red-50 hover:border-red-300 hover:text-red-600 transition-all duration-200 transform hover:scale-105"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length + (actions ? 1 : 0)}
                    className="text-center py-12 text-gray-500"
                  >
                    <div className="flex flex-col items-center gap-4">
                      <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center">
                        <Search className="h-8 w-8 text-gray-400" />
                      </div>
                      <div>
                        <p className="text-lg font-medium text-gray-600">
                          {searchTerm ? 'No results found' : emptyMessage}
                        </p>
                        {searchTerm && (
                          <p className="text-sm text-gray-500 mt-1">
                            Try adjusting your search terms
                          </p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {paginated && (
          <div className="mt-6 flex flex-col sm:flex-row justify-between items-center gap-4">
            <div className="text-sm text-gray-600">
              Showing {startIndex} to {endIndex} of {isServerPaginated ? (pagination.totalItems || 0) : sortedData.length} entries
            </div>

            <div className="flex items-center gap-2">
              <select
                className="border rounded px-2 py-1 text-sm"
                value={pageSizeDerived}
                onChange={handlePageSizeChangeInternal}
              >
                {[10, 20, 50, 100].map((size) => (
                  <option key={size} value={size}>{size}/page</option>
                ))}
              </select>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChangeInternal(effectiveCurrentPage - 1)}
                disabled={effectiveCurrentPage === 1}
                className="hover:bg-gray-100 transition-colors duration-200"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>

              {getPaginationButtons()}

              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChangeInternal(effectiveCurrentPage + 1)}
                disabled={effectiveCurrentPage === totalPages}
                className="hover:bg-gray-100 transition-colors duration-200"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
