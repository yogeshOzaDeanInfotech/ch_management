import { memo, useCallback, useMemo, lazy, Suspense } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import dynamic from 'next/dynamic';
import Layout from '../components/layout/Layout';
import { OptimizedDataTable } from '../components/common/OptimizedDataTable';
import { usePaginatedQuery } from '../hooks/usePaginatedQuery';
import { Button } from '../components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '../components/ui/avatar';
import { Badge } from '../components/ui/badge';
import { 
  User, 
  Plus, 
  Search, 
  Filter, 
  Download, 
  RefreshCw,
  Loader2 
} from 'lucide-react';
import { formatDate, formatCurrency } from '../lib/utils';

// Lazy load heavy components
const StudentFormDialog = dynamic(
  () => import('../components/forms/StudentFormDialog'),
  { 
    loading: () => <Loader2 className="h-6 w-6 animate-spin" />,
    ssr: false 
  }
);

const FilterPanel = dynamic(
  () => import('../components/common/FilterPanel'),
  { 
    loading: () => <div className="h-16" />,
    ssr: false 
  }
);

// API functions
const fetchStudents = async (params) => {
  const queryString = new URLSearchParams(params).toString();
  const response = await fetch(`/api/students?${queryString}`);
  if (!response.ok) throw new Error('Failed to fetch students');
  const data = await response.json();
  return {
    data: data.data,
    pagination: data.pagination,
  };
};

const fetchDepartments = async () => {
  const response = await fetch('/api/departments');
  if (!response.ok) throw new Error('Failed to fetch departments');
  return response.json();
};

// Memoized components
const StudentRow = memo(({ student, onEdit, onDelete }) => {
  const statusColors = {
    NEW: 'blue',
    PASS: 'green',
    CANCELLED: 'red',
    REVERT: 'yellow',
    HOLD: 'gray',
  };

  return (
    <>
      <td className="px-4 py-3">
        <div className="flex items-center space-x-3">
          <Avatar className="h-10 w-10">
            <AvatarImage src={student.avatarUrl} />
            <AvatarFallback>{student.name.charAt(0)}</AvatarFallback>
          </Avatar>
          <div>
            <div className="font-medium text-gray-900">{student.name}</div>
            <div className="text-sm text-gray-500">{student.studentId}</div>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="text-sm">
          <div className="text-gray-900">{student.email || '-'}</div>
          <div className="text-gray-500">{student.mobile || '-'}</div>
        </div>
      </td>
      <td className="px-4 py-3">
        <Badge variant="secondary">{student.department.name}</Badge>
      </td>
      <td className="px-4 py-3">
        <div className="text-sm text-gray-900">
          {student.skills || '-'}
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="text-sm">
          <div className="font-medium text-gray-900">
            {formatCurrency(student.totalChequeAmount)}
          </div>
          <div className="text-gray-500">
            {student.totalCheques} cheques
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap gap-1">
          {Object.entries(student.chequeStatusSummary || {}).map(([status, count]) => (
            <Badge
              key={status}
              variant="outline"
              className={`text-${statusColors[status]}-600 border-${statusColors[status]}-600`}
            >
              {status}: {count}
            </Badge>
          ))}
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center space-x-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onEdit(student)}
          >
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(student)}
            className="text-red-600 hover:text-red-800"
          >
            Delete
          </Button>
        </div>
      </td>
    </>
  );
});

StudentRow.displayName = 'StudentRow';

export default function StudentsOptimized() {
  const queryClient = useQueryClient();
  
  // Use optimized pagination hook
  const {
    data: students,
    pagination,
    isLoading,
    isFetching,
    page,
    goToPage,
    search,
    setSearch,
    filters,
    updateFilters,
    refetch,
  } = usePaginatedQuery({
    queryKey: ['students'],
    queryFn: fetchStudents,
    pageSize: 20,
  });

  // Departments query
  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: fetchDepartments,
    staleTime: 300000, // 5 minutes
  });

  // Table columns configuration
  const columns = useMemo(() => [
    { key: 'name', label: 'Student' },
    { key: 'contact', label: 'Contact' },
    { key: 'department', label: 'Department' },
    { key: 'skills', label: 'Skills' },
    { key: 'cheques', label: 'Cheques' },
    { key: 'status', label: 'Status' },
    { key: 'actions', label: 'Actions' },
  ], []);

  // Handlers
  const handleEdit = useCallback((student) => {
    // Open edit dialog
    console.log('Edit student:', student);
  }, []);

  const handleDelete = useCallback(async (student) => {
    if (!confirm(`Are you sure you want to delete ${student.name}?`)) return;

    try {
      const response = await fetch(`/api/students/${student.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message || 'Failed to delete student');
      }

      toast.success('Student deleted successfully');
      
      // Invalidate and refetch
      queryClient.invalidateQueries(['students']);
    } catch (error) {
      toast.error(error.message);
    }
  }, [queryClient]);

  const handleExport = useCallback(async () => {
    try {
      const allData = await fetchStudents({ pageSize: 10000 });
      
      // Create CSV
      const csv = [
        ['Name', 'Student ID', 'Email', 'Mobile', 'Department', 'Skills', 'Total Cheques', 'Total Amount'],
        ...allData.data.map(s => [
          s.name,
          s.studentId,
          s.email || '',
          s.mobile || '',
          s.department.name,
          s.skills || '',
          s.totalCheques,
          s.totalChequeAmount,
        ])
      ].map(row => row.join(',')).join('\n');

      // Download
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `students_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      
      toast.success('Export completed');
    } catch (error) {
      toast.error('Export failed');
    }
  }, []);

  // Render row function for the table
  const renderStudentRow = useCallback((student) => (
    <StudentRow
      key={student.id}
      student={student}
      onEdit={handleEdit}
      onDelete={handleDelete}
    />
  ), [handleEdit, handleDelete]);

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Students</h1>
            <p className="text-gray-600">
              Manage student information and track their progress
            </p>
          </div>
          
          <div className="flex items-center space-x-3">
            <Button
              variant="outline"
              onClick={handleExport}
              disabled={isLoading || students.length === 0}
            >
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            <Button
              variant="outline"
              onClick={refetch}
              disabled={isFetching}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Suspense fallback={<Button disabled><Loader2 className="h-4 w-4 animate-spin" /></Button>}>
              <StudentFormDialog
                trigger={
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Student
                  </Button>
                }
                departments={departments}
              />
            </Suspense>
          </div>
        </div>

        {/* Filters */}
        <Suspense fallback={<div className="h-16 bg-gray-100 animate-pulse rounded" />}>
          <FilterPanel
            filters={[
              {
                type: 'search',
                placeholder: 'Search by name, email, mobile...',
                value: search,
                onChange: setSearch,
              },
              {
                type: 'select',
                label: 'Department',
                value: filters.departmentId || '',
                onChange: (value) => updateFilters({ departmentId: value }),
                options: [
                  { value: '', label: 'All Departments' },
                  ...departments.map(d => ({ value: d.id, label: d.name })),
                ],
              },
              {
                type: 'select',
                label: 'Has Cheques',
                value: filters.hasCheques || '',
                onChange: (value) => updateFilters({ hasCheques: value }),
                options: [
                  { value: '', label: 'All' },
                  { value: 'yes', label: 'With Cheques' },
                  { value: 'no', label: 'Without Cheques' },
                ],
              },
            ]}
          />
        </Suspense>

        {/* Data Table */}
        <OptimizedDataTable
          data={students}
          columns={columns}
          pagination={pagination}
          onPageChange={goToPage}
          onPageSizeChange={(size) => updateFilters({ pageSize: parseInt(size) })}
          isLoading={isLoading}
          isFetching={isFetching}
          renderRow={renderStudentRow}
          enableVirtualization={students.length > 50}
          emptyMessage="No students found. Add your first student to get started."
        />

        {/* Summary Stats */}
        {!isLoading && students.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
            <div className="bg-white p-4 rounded-lg shadow-sm border">
              <div className="text-sm text-gray-600">Total Students</div>
              <div className="text-2xl font-bold text-gray-900">
                {pagination.totalCount}
              </div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow-sm border">
              <div className="text-sm text-gray-600">Total Cheque Amount</div>
              <div className="text-2xl font-bold text-gray-900">
                {formatCurrency(
                  students.reduce((sum, s) => sum + s.totalChequeAmount, 0)
                )}
              </div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow-sm border">
              <div className="text-sm text-gray-600">Average per Student</div>
              <div className="text-2xl font-bold text-gray-900">
                {formatCurrency(
                  students.reduce((sum, s) => sum + s.totalChequeAmount, 0) / students.length
                )}
              </div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow-sm border">
              <div className="text-sm text-gray-600">Active Students</div>
              <div className="text-2xl font-bold text-gray-900">
                {students.filter(s => s.totalCheques > 0).length}
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}