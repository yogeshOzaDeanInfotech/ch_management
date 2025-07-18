import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import ProtectedPage from '../components/layout/ProtectedPage';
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
import { PieChart, BarChart, LineChart } from '../components/common/Chart';
import { formatCurrency, formatDate } from '../lib/utils';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table';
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
} from 'lucide-react';

const fetchDashboardStats = async filters => {
  const params = new URLSearchParams();

  // Add all filters to query params
  Object.entries(filters).forEach(([key, value]) => {
    if (value && value !== 'all' && value !== '') {
      params.append(key, value);
    }
  });

  const response = await fetch(`/api/dashboard/stats?${params}`);
  if (!response.ok) throw new Error('Failed to fetch dashboard stats');
  return response.json();
};

const fetchDepartments = async () => {
  const response = await fetch('/api/departments');
  if (!response.ok) throw new Error('Failed to fetch departments');
  return response.json();
};

const fetchEmployees = async () => {
  const response = await fetch('/api/employees');
  if (!response.ok) throw new Error('Failed to fetch employees');
  return response.json();
};

const fetchBanks = async () => {
  const response = await fetch('/api/cheques');
  if (!response.ok) throw new Error('Failed to fetch banks');
  const cheques = await response.json();
  const banks = [...new Set(cheques.map(cheque => cheque.bankName))].filter(Boolean);
  return banks;
};

const fetchServiceProviders = async () => {
  const response = await fetch('/api/service-providers');
  if (!response.ok) throw new Error('Failed to fetch service providers');
  return response.json();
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
  const [filters, setFilters] = useState({
    period: 'all',
    departmentId: 'all',
    employeeId: 'all',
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

  const {
    data: stats,
    isLoading: statsLoading,
    refetch,
  } = useQuery({
    queryKey: ['dashboard-stats', filters],
    queryFn: () => fetchDashboardStats(filters),
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  const { data: departments } = useQuery({
    queryKey: ['departments'],
    queryFn: fetchDepartments,
  });

  const { data: employees } = useQuery({
    queryKey: ['employees'],
    queryFn: fetchEmployees,
  });

  const { data: banks } = useQuery({
    queryKey: ['banks'],
    queryFn: fetchBanks,
  });

  const { data: serviceProviders } = useQuery({
    queryKey: ['service-providers'],
    queryFn: fetchServiceProviders,
  });

  // Filter employees by selected department
  const filteredEmployees = useMemo(() => {
    if (!employees || filters.departmentId === 'all') return employees;
    return employees.filter(emp => emp.departmentId === filters.departmentId);
  }, [employees, filters.departmentId]);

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
  };

  const clearFilters = () => {
    setFilters({
      period: 'all',
      departmentId: 'all',
      employeeId: 'all',
      status: 'all',
      serviceProviderId: 'all',
      bankName: 'all',
      minAmount: '',
      maxAmount: '',
      startDate: '',
      endDate: '',
      searchTerm: '',
    });
  };

  const getActiveFiltersCount = () => {
    return Object.values(filters).filter(value => value && value !== 'all' && value !== '').length;
  };

  // CSV Export function
  const exportToCSV = () => {
    if (!stats?.recentCheques || stats.recentCheques.length === 0) {
      alert('No data to export');
      return;
    }

    // Define CSV headers
    const headers = [
      'Cheque No',
      'Amount',
      'Employee',
      'Department',
      'Service Provider',
      'Status',
      'Issue Date',
    ];

    // Convert table data to CSV rows
    const csvRows = [
      headers.join(','), // Header row
      ...stats.recentCheques.map(cheque =>
        [
          cheque.chequeNo,
          // Format amount as plain number without currency symbol
          cheque.amount ? cheque.amount.toString() : '0',
          cheque.allocatedEmployee?.name || '',
          cheque.allocatedEmployee?.department?.name || '',
          cheque.serviceProvider?.name || 'Not Assigned',
          statusLabels[cheque.status] || cheque.status,
          // Format date properly - ensure it's a date, not status text
          cheque.issueDate ? formatDate(cheque.issueDate) : '',
        ].join(',')
      ),
    ];

    // Create CSV content
    const csvContent = csvRows.join('\n');

    // Create blob and download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');

    // Generate filename with current date
    const today = new Date();
    const dateString = today.toISOString().split('T')[0]; // YYYY-MM-DD format
    const filename = `cheques-export-${dateString}.csv`;

    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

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
              Welcome to NWS Finance Manager System Dashboard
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

                {/* Employee Filter */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Employee</label>
                  <Select
                    value={filters.employeeId}
                    onValueChange={value => handleFilterChange('employeeId', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All Employees" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Employees</SelectItem>
                      {filteredEmployees?.map(emp => (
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

        {/* Recent Cheques Table */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Recent Cheques</CardTitle>
                <CardDescription>
                  Latest cheque transactions with detailed information
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm">
                  <Eye className="h-4 w-4 mr-2" />
                  View All
                </Button>
                <Button variant="outline" size="sm" onClick={exportToCSV}>
                  <Download className="h-4 w-4 mr-2" />
                  Export
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cheque No</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Employee</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Service Provider</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Issue Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats?.recentCheques?.map(cheque => (
                    <TableRow key={cheque.id} className="hover:bg-gray-50">
                      <TableCell className="font-medium">{cheque.chequeNo}</TableCell>
                      <TableCell className="font-semibold">
                        {formatCurrency(cheque.amount)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <User className="h-3 w-3 text-gray-500" />
                          {cheque.allocatedEmployee?.name}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Building2 className="h-3 w-3 text-gray-500" />
                          {cheque.allocatedEmployee?.department?.name}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Building2 className="h-3 w-3 text-gray-500" />
                          {cheque.serviceProvider?.name || 'Not Assigned'}
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(cheque.status)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-3 w-3 text-gray-500" />
                          {formatDate(cheque.issueDate)}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </ProtectedPage>
  );
}
