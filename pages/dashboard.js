import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/router';
import ProtectedPage from '../components/layout/ProtectedPage';
import * as XLSX from 'xlsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import dynamic from 'next/dynamic';
const PieChart = dynamic(() => import('../components/common/Chart').then(m => m.PieChart), { ssr: false });
const BarChart = dynamic(() => import('../components/common/Chart').then(m => m.BarChart), { ssr: false });
const LineChart = dynamic(() => import('../components/common/Chart').then(m => m.LineChart), { ssr: false });
import DataTable from '../components/common/DataTable';
import { formatCurrency, formatDate } from '../lib/utils';
import {
  Receipt,
  Users,
  Building2,
  TrendingUp,
  Filter,
  Search,
  Calendar,
  DollarSign,
  User,
  Banknote,
  RefreshCw,
  Download,
  Eye,
  BarChart3,
  PieChart as PieChartIcon,
  TrendingDown,
  Clock,
  CheckCircle,
  XCircle,
  RotateCcw,
  Plus,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useSession } from 'next-auth/react';

const fetchDashboardStats = async (filters, page = 1, pageSize = 10) => {
  const params = new URLSearchParams();

  // Add all filters to query params
  Object.entries(filters).forEach(([key, value]) => {
    if (value && value !== 'all' && value !== '') {
      params.append(key, value);
    }
  });

  // Add pagination params
  params.append('page', page.toString());
  params.append('pageSize', pageSize.toString());

  const response = await fetch(`/api/dashboard/stats?${params}`);
  if (!response.ok) throw new Error('Failed to fetch dashboard stats');
  return response.json();
};

const fetchDepartments = async () => {
  const response = await fetch('/api/departments?page=1&pageSize=1000');
  if (!response.ok) throw new Error('Failed to fetch departments');
  const data = await response.json();
  return Array.isArray(data) ? data : data.departments;
};

const fetchStudents = async () => {
  const response = await fetch('/api/students?page=1&pageSize=1000');
  if (!response.ok) throw new Error('Failed to fetch students');
  const data = await response.json();
  return Array.isArray(data) ? data : data.students;
};

const fetchBanks = async () => {
  // Bank name is not a field on Cheque in current schema. Return empty list for now.
  return [];
};

const fetchServiceProviders = async () => {
  const response = await fetch('/api/service-providers?page=1&pageSize=1000');
  if (!response.ok) throw new Error('Failed to fetch service providers');
  const data = await response.json();
  return Array.isArray(data) ? data : data.serviceProviders;
};

const statusColors = {
  NEW: '#3b82f6',
  CANCELLED: '#ef4444',
  PASS: '#22c55e',
  REVERT: '#f59e0b',
  HOLD: '#6b7280',
};

const statusLabels = {
  NEW: 'New',
  CANCELLED: 'Cancelled',
  PASS: 'Passed',
  REVERT: 'Reverted',
  HOLD: 'On Hold',
};

const statusIcons = {
  NEW: Plus,
  CANCELLED: XCircle,
  PASS: CheckCircle,
  REVERT: RotateCcw,
  HOLD: Clock,
};

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [filters, setFilters] = useState({
    period: 'all',
    departmentId: 'all',
    studentId: 'all',
    status: 'all',
    serviceProviderId: 'all',
    bankName: 'all',
    minAmount: '',
    maxAmount: '',
    startDate: '',
    endDate: '',
    searchTerm: '',
  });

  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [chartType, setChartType] = useState('pie'); // pie, bar, line
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const {
    data: stats,
    isLoading: statsLoading,
    refetch,
  } = useQuery({
    queryKey: ['dashboard-stats', filters, currentPage, pageSize],
    queryFn: () => fetchDashboardStats(filters, currentPage, pageSize),
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  const { data: departments } = useQuery({
    queryKey: ['departments'],
    queryFn: fetchDepartments,
  });

  const { data: students } = useQuery({
    queryKey: ['students'],
    queryFn: fetchStudents,
  });

  const { data: banks } = useQuery({
    queryKey: ['banks'],
    queryFn: fetchBanks,
  });

  const { data: serviceProviders } = useQuery({
    queryKey: ['service-providers'],
    queryFn: fetchServiceProviders,
  });

  // Filter students by selected department
  const filteredStudents = useMemo(() => {
    if (!students || filters.departmentId === 'all') return students;
    return students.filter(emp => emp.departmentId === filters.departmentId);
  }, [students, filters.departmentId]);

  // Prepare chart data
  const pieChartData = stats?.chequesByStatus
    ? {
        labels: stats.chequesByStatus.map(item => statusLabels[item.status]),
        datasets: [
          {
            data: stats.chequesByStatus.map(item => item.count),
            backgroundColor: stats.chequesByStatus.map(item => statusColors[item.status]),
            borderWidth: 2,
            borderColor: '#ffffff',
          },
        ],
      }
    : null;

  const barChartData = stats?.departmentStats
    ? {
        labels: stats.departmentStats.map(dept => dept.name),
        datasets: [
          {
            label: 'Total Cheques',
            data: stats.departmentStats.map(dept => dept.totalCheques),
            backgroundColor: '#3b82f6',
            borderColor: '#1d4ed8',
            borderWidth: 1,
          },
          {
            label: 'Total Amount (₹)',
            data: stats.departmentStats.map(dept => dept.totalAmount / 1000),
            backgroundColor: '#10b981',
            borderColor: '#059669',
            borderWidth: 1,
            yAxisID: 'y1',
          },
        ],
      }
    : null;

  const lineChartData = stats?.trendData
    ? {
        labels: stats.trendData.map(item => item.date),
        datasets: [
          {
            label: 'Cheques Created',
            data: stats.trendData.map(item => item.count),
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            tension: 0.4,
          },
          {
            label: 'Amount (₹)',
            data: stats.trendData.map(item => item.amount / 1000),
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            tension: 0.4,
            yAxisID: 'y1',
          },
        ],
      }
    : null;

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'top' },
      tooltip: {
        callbacks: {
          label: function (context) {
            if (
              context.dataset.label === 'Total Amount (₹)' ||
              context.dataset.label === 'Amount (₹)'
            ) {
              return `${context.dataset.label}: ₹${(context.parsed.y * 1000).toLocaleString()}`;
            }
            return `${context.dataset.label}: ${context.parsed.y}`;
          },
        },
      },
    },
    scales: {
      y: {
        type: 'linear',
        display: true,
        position: 'left',
      },
      y1: {
        type: 'linear',
        display: true,
        position: 'right',
        grid: { drawOnChartArea: false },
        ticks: {
          callback: function (value) {
            return '₹' + (value * 1000).toLocaleString();
          },
        },
      },
    },
  };

  const getStatusBadge = status => {
    const variants = {
      CANCELLED: 'destructive',
      PASS: 'success',
      REVERT: 'warning',
      HOLD: 'secondary',
    };
    return <Badge variant={variants[status] || 'secondary'}>{statusLabels[status]}</Badge>;
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setCurrentPage(1); // Reset to first page when filters change
  };

  const clearFilters = () => {
    setFilters({
      period: 'all',
      departmentId: 'all',
      studentId: 'all',
      status: 'all',
      serviceProviderId: 'all',
      bankName: 'all',
      minAmount: '',
      maxAmount: '',
      startDate: '',
      endDate: '',
      searchTerm: '',
    });
    setCurrentPage(1); // Reset to first page when clearing filters
  };

  const getActiveFiltersCount = () => {
    return Object.values(filters).filter(value => value && value !== 'all' && value !== '').length;
  };

  // DataTable columns configuration
  const chequeColumns = [
    {
      key: 'chequeNo',
      header: 'Cheque No',
      sortable: true,
    },
    {
      key: 'amount',
      header: 'Amount',
      sortable: true,
      render: item => formatCurrency(item.amount),
    },
    {
      key: 'studentName',
      header: 'Student',
      sortable: true,
      render: item => (
        <div className="flex items-center gap-2">
          <User className="h-3 w-3 text-gray-500" />
          {item.allocatedStudent?.name || 'Not Assigned'}
        </div>
      ),
    },
    {
      key: 'departmentName',
      header: 'Department',
      sortable: true,
      render: item => (
        <div className="flex items-center gap-2">
          <Building2 className="h-3 w-3 text-gray-500" />
          {item.allocatedStudent?.department?.name || 'N/A'}
        </div>
      ),
    },
    {
      key: 'serviceProviderName',
      header: 'Service Provider',
      sortable: true,
      render: item => (
        <div className="flex items-center gap-2">
          <Building2 className="h-3 w-3 text-gray-500" />
          {item.serviceProvider?.name || 'Not Assigned'}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: item => getStatusBadge(item.status),
    },
    {
      key: 'issueDate',
      header: 'Issue Date',
      sortable: true,
      render: item => (
        <div className="flex items-center gap-2">
          <Calendar className="h-3 w-3 text-gray-500" />
          {formatDate(item.issueDate)}
        </div>
      ),
    },
  ];

  // Helper function to format date for Excel
  const formatDateForExcel = dateString => {
    if (!dateString) return '';

    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return '';

      // Return date object for proper Excel date formatting
      return date;
    } catch (error) {
      console.error('Date formatting error:', error);
      return '';
    }
  };

  // Excel Export function - Export all filtered data with formatting
  const exportToExcel = async () => {
    try {
      // Fetch all data for export (without pagination)
      const params = new URLSearchParams();

      // Add all filters to query params
      Object.entries(filters).forEach(([key, value]) => {
        if (value && value !== 'all' && value !== '') {
          params.append(key, value);
        }
      });

      // Request all data for export
      params.append('page', '1');
      params.append('pageSize', '10000'); // Large number to get all data

      const response = await fetch(`/api/dashboard/stats?${params}`);
      if (!response.ok) throw new Error('Failed to fetch data for export');

      const exportData = await response.json();

      if (!exportData.recentCheques || exportData.recentCheques.length === 0) {
        alert('No data to export');
        return;
      }

      // Define headers
      const headers = [
        'Cheque No',
        'Amount',
        'Student',
        'Department',
        'Service Provider',
        'Status',
        'Issue Date',
      ];

      // Prepare data for Excel
      const excelData = [
        headers, // Header row
        ...exportData.recentCheques.map(cheque => [
          cheque.chequeNo,
          cheque.amount || 0,
          cheque.allocatedStudent?.name || '',
          cheque.allocatedStudent?.department?.name || '',
          cheque.serviceProvider?.name || 'Not Assigned',
          statusLabels[cheque.status] || cheque.status,
          formatDateForExcel(cheque.issueDate),
        ]),
      ];

      // Create workbook and worksheet
      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.aoa_to_sheet(excelData);

      // Set column widths
      const columnWidths = [
        { wch: 12 }, // Cheque No
        { wch: 15 }, // Amount
        { wch: 20 }, // Student
        { wch: 18 }, // Department
        { wch: 20 }, // Service Provider
        { wch: 12 }, // Status
        { wch: 15 }, // Issue Date
      ];
      worksheet['!cols'] = columnWidths;

      // Style the header row (make it bold)
      const headerRange = XLSX.utils.decode_range(worksheet['!ref']);
      for (let col = headerRange.s.c; col <= headerRange.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: 0, c: col });
        if (worksheet[cellAddress]) {
          worksheet[cellAddress].s = {
            font: { bold: true },
            fill: { fgColor: { rgb: 'CCCCCC' } }, // Light gray background
            alignment: { horizontal: 'center' },
          };
        }
      }

      // Add the worksheet to workbook
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Cheques Data');

      // Generate filename with current date and filters
      const today = new Date();
      const dateString = today.toISOString().split('T')[0]; // YYYY-MM-DD format
      const filterString = Object.entries(filters)
        .filter(([_, value]) => value && value !== 'all' && value !== '')
        .map(([key, value]) => `${key}-${value}`)
        .join('_');

      const filename = filterString
        ? `cheques-export-${dateString}-${filterString}.xlsx`
        : `cheques-export-${dateString}.xlsx`;

      // Write and download the file
      XLSX.writeFile(workbook, filename);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Failed to export data. Please try again.');
    }
  };

  // Restrict dashboard for normal users
  if (status === 'loading') {
    return null;
  }
  if (session?.user?.role === 'user') {
    if (typeof window !== 'undefined') {
      router.replace('/departments');
    }
    return null;
  }

  if (statsLoading) {
    return (
      <ProtectedPage>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
        </div>
      </ProtectedPage>
    );
  }

  return (
    <ProtectedPage>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Welcome to NWS Soft Application System
            </h1>
            <p className="text-gray-600 mt-1">Comprehensive financial management and analytics</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" onClick={() => refetch()} className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className="flex items-center gap-2"
            >
              <Filter className="h-4 w-4" />
              Filters
              {getActiveFiltersCount() > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {getActiveFiltersCount()}
                </Badge>
              )}
            </Button>
          </div>
        </div>

        {/* Advanced Filters */}
        {showAdvancedFilters && (
          <Card className="border-2 border-blue-100 bg-blue-50/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Filter className="h-5 w-5" />
                Advanced Filters
              </CardTitle>
              <CardDescription>
                Filter data by multiple criteria for detailed analysis
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Period Filter */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Time Period</label>
                  <Select
                    value={filters.period}
                    onValueChange={value => handleFilterChange('period', value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Time</SelectItem>
                      <SelectItem value="today">Today</SelectItem>
                      <SelectItem value="weekly">This Week</SelectItem>
                      <SelectItem value="monthly">This Month</SelectItem>
                      <SelectItem value="quarterly">This Quarter</SelectItem>
                      <SelectItem value="yearly">This Year</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Department Filter */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Department</label>
                  <Select
                    value={filters.departmentId}
                    onValueChange={value => handleFilterChange('departmentId', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All Departments" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Departments</SelectItem>
                      {departments?.map(dept => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Student Filter */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Student</label>
                  <Select
                    value={filters.studentId}
                    onValueChange={value => handleFilterChange('studentId', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All Students" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Students</SelectItem>
                      {filteredStudents?.map(emp => (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Status Filter */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Status</label>
                  <Select
                    value={filters.status}
                    onValueChange={value => handleFilterChange('status', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All Statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      {Object.entries(statusLabels).map(([key, label]) => (
                        <SelectItem key={key} value={key}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Service Provider Filter */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Service Provider</label>
                  <Select
                    value={filters.serviceProviderId}
                    onValueChange={value => handleFilterChange('serviceProviderId', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All Service Providers" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Service Providers</SelectItem>
                      {serviceProviders?.map(provider => (
                        <SelectItem key={provider.id} value={provider.id}>
                          {provider.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Amount Range */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Min Amount (₹)</label>
                  <Input
                    type="number"
                    placeholder="0"
                    value={filters.minAmount}
                    onChange={e => handleFilterChange('minAmount', e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Max Amount (₹)</label>
                  <Input
                    type="number"
                    placeholder="∞"
                    value={filters.maxAmount}
                    onChange={e => handleFilterChange('maxAmount', e.target.value)}
                  />
                </div>

                {/* Date Range */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Start Date</label>
                  <Input
                    type="date"
                    value={filters.startDate}
                    onChange={e => handleFilterChange('startDate', e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">End Date</label>
                  <Input
                    type="date"
                    value={filters.endDate}
                    onChange={e => handleFilterChange('endDate', e.target.value)}
                  />
                </div>

                {/* Search Term */}
                <div className="space-y-2 md:col-span-2 lg:col-span-4">
                  <label className="text-sm font-medium">Search</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search by cheque number, payee name, or bank..."
                      value={filters.searchTerm}
                      onChange={e => handleFilterChange('searchTerm', e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <Button variant="outline" onClick={clearFilters}>
                  Clear All Filters
                </Button>
                <Button onClick={() => setShowAdvancedFilters(false)}>Apply Filters</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-blue-900">Total Cheques</CardTitle>
              <Receipt className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-900">
                {stats?.summary.totalCheques || 0}
              </div>
              <p className="text-xs text-blue-700 mt-1">Across all departments</p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-green-900">Total Amount</CardTitle>
              <TrendingUp className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-900">
                {formatCurrency(stats?.summary.totalAmount || 0)}
              </div>
              <p className="text-xs text-green-700 mt-1">Combined value</p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-purple-900">Departments</CardTitle>
              <Building2 className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-900">
                {stats?.departmentStats.length || 0}
              </div>
              <p className="text-xs text-purple-700 mt-1">Active departments</p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-orange-900">Avg. Amount</CardTitle>
              <DollarSign className="h-4 w-4 text-orange-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-900">
                {stats?.summary.totalCheques > 0
                  ? formatCurrency(stats.summary.totalAmount / stats.summary.totalCheques)
                  : formatCurrency(0)}
              </div>
              <p className="text-xs text-orange-700 mt-1">Per cheque</p>
            </CardContent>
          </Card>
        </div>

        {/* Status Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats?.chequesByStatus?.map(status => {
            const Icon = statusIcons[status.status];
            const color = statusColors[status.status];
            return (
              <Card key={status.status} className="border-l-4" style={{ borderLeftColor: color }}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">
                        {statusLabels[status.status]}
                      </p>
                      <p className="text-2xl font-bold" style={{ color }}>
                        {status.count}
                      </p>
                      <p className="text-xs text-gray-500">{formatCurrency(status.amount)}</p>
                    </div>
                    <Icon className="h-8 w-8" style={{ color }} />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Charts Section */}
        <div className="space-y-6">
          {/* Chart Type Selector */}
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Analytics</h2>
            <div className="flex items-center gap-2">
              <Button
                variant={chartType === 'pie' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setChartType('pie')}
              >
                <PieChartIcon className="h-4 w-4 mr-2" />
                Pie
              </Button>
              <Button
                variant={chartType === 'bar' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setChartType('bar')}
              >
                <BarChart3 className="h-4 w-4 mr-2" />
                Bar
              </Button>
              <Button
                variant={chartType === 'line' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setChartType('line')}
              >
                <TrendingUp className="h-4 w-4 mr-2" />
                Trend
              </Button>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {chartType === 'pie' && pieChartData && (
              <PieChart
                title="Cheques by Status"
                description="Distribution of cheques by their current status"
                data={pieChartData}
              />
            )}
            {chartType === 'bar' && barChartData && (
              <BarChart
                title="Department Overview"
                description="Cheques and amounts by department"
                data={barChartData}
                options={chartOptions}
              />
            )}
            {chartType === 'line' && lineChartData && (
              <LineChart
                title="Cheque Trends"
                description="Cheque creation trends over time"
                data={lineChartData}
                options={chartOptions}
              />
            )}

            {/* Department Performance */}
            <Card>
              <CardHeader>
                <CardTitle>Department Performance</CardTitle>
                <CardDescription>Top performing departments by cheque count</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {stats?.departmentStats
                    ?.sort((a, b) => b.totalCheques - a.totalCheques)
                    .slice(0, 5)
                    .map((dept, index) => (
                      <div key={dept.id} className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                            <span className="text-sm font-bold text-blue-600">{index + 1}</span>
                          </div>
                          <div>
                            <p className="font-medium">{dept.name}</p>
                            <p className="text-sm text-gray-500">{dept.totalCheques} cheques</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">{formatCurrency(dept.totalAmount)}</p>
                          <p className="text-sm text-gray-500">
                            {dept.totalCheques > 0
                              ? formatCurrency(dept.totalAmount / dept.totalCheques)
                              : formatCurrency(0)}{' '}
                            avg
                          </p>
                        </div>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>

            {/* Service Provider Performance */}
            <Card>
              <CardHeader>
                <CardTitle>Service Provider Performance</CardTitle>
                <CardDescription>
                  Top service providers by amount paid (completed cheques)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {stats?.serviceProviderStats
                    ?.sort((a, b) => b.amountPaid - a.amountPaid)
                    .slice(0, 5)
                    .map((provider, index) => (
                      <div key={provider.id} className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center">
                            <span className="text-sm font-bold text-indigo-600">{index + 1}</span>
                          </div>
                          <div>
                            <p className="font-medium">{provider.name}</p>
                            <p className="text-sm text-gray-500">
                              {provider.completedChequeCount || 0}{' '}
                              {provider.completedChequeCount === 1 ? 'cheque' : 'cheques'} completed
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-green-600">
                            {formatCurrency(provider.amountPaid || 0)}
                          </p>
                          <p className="text-sm text-gray-500">
                            {provider.completedChequeCount > 0
                              ? formatCurrency(provider.amountPaid / provider.completedChequeCount)
                              : formatCurrency(0)}{' '}
                            avg per cheque
                          </p>
                        </div>
                      </div>
                    ))}
                  {(!stats?.serviceProviderStats || stats.serviceProviderStats.length === 0) && (
                    <div className="text-center py-8 text-gray-500">
                      <Building2 className="h-12 w-12 mx-auto mb-2 text-gray-300" />
                      <p>No service providers found</p>
                      <p className="text-sm">
                        Service providers will appear here once assigned to cheques
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Recent Cheques Table with Pagination */}
        <DataTable
          title="Recent Cheques"
          description="Latest cheque transactions with detailed information"
          data={stats?.recentCheques || []}
          columns={chequeColumns}
          loading={statsLoading}
          paginated={false} // We'll handle pagination manually since it's server-side
          searchable={false} // We'll use the dashboard filters instead
          sortable={true}
          actions={false}
          emptyMessage="No cheques found matching the current filters"
          onRefresh={refetch}
          onAdd={() => router.push('/cheques')}
          onExport={exportToExcel}
          className="shadow-lg"
        />

        {/* Custom Pagination Controls */}
        {stats?.pagination && (
          <Card className="mt-4">
            <CardContent className="p-4">
              <div className="flex flex-col lg:flex-row justify-between items-center gap-4">
                {/* Results Info */}
                <div className="text-sm text-gray-600">
                  Showing {(stats.pagination.currentPage - 1) * stats.pagination.itemsPerPage + 1}{' '}
                  to{' '}
                  {Math.min(
                    stats.pagination.currentPage * stats.pagination.itemsPerPage,
                    stats.pagination.totalItems
                  )}{' '}
                  of {stats.pagination.totalItems} entries
                </div>

                {/* Pagination Controls */}
                <div className="flex items-center gap-4">
                  {/* Page Size Selector */}
                  <div className="flex items-center gap-2">
                    <label className="text-sm text-gray-600">Show:</label>
                    <Select
                      value={pageSize.toString()}
                      onValueChange={value => {
                        setPageSize(parseInt(value));
                        setCurrentPage(1); // Reset to first page when changing page size
                      }}
                    >
                      <SelectTrigger className="w-20">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="20">20</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                        <SelectItem value="100">100</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Navigation Buttons - Only show if multiple pages */}
                  {stats.pagination.totalPages > 1 && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(stats.pagination.currentPage - 1)}
                        disabled={!stats.pagination.hasPreviousPage}
                        className="hover:bg-gray-100 transition-colors duration-200"
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Previous
                      </Button>

                      {/* Page Numbers */}
                      <div className="flex items-center gap-1">
                        {Array.from(
                          { length: Math.min(5, stats.pagination.totalPages) },
                          (_, i) => {
                            let pageNum;
                            if (stats.pagination.totalPages <= 5) {
                              pageNum = i + 1;
                            } else if (stats.pagination.currentPage <= 3) {
                              pageNum = i + 1;
                            } else if (
                              stats.pagination.currentPage >=
                              stats.pagination.totalPages - 2
                            ) {
                              pageNum = stats.pagination.totalPages - 4 + i;
                            } else {
                              pageNum = stats.pagination.currentPage - 2 + i;
                            }

                            return (
                              <Button
                                key={pageNum}
                                variant={
                                  stats.pagination.currentPage === pageNum ? 'default' : 'outline'
                                }
                                size="sm"
                                onClick={() => setCurrentPage(pageNum)}
                                className={`min-w-[40px] transition-all duration-200 ${
                                  stats.pagination.currentPage === pageNum
                                    ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-md'
                                    : 'hover:bg-gray-100'
                                }`}
                              >
                                {pageNum}
                              </Button>
                            );
                          }
                        )}
                      </div>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(stats.pagination.currentPage + 1)}
                        disabled={!stats.pagination.hasNextPage}
                        className="hover:bg-gray-100 transition-colors duration-200"
                      >
                        Next
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </ProtectedPage>
  );
}
