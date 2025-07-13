import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import ProtectedPage from "../components/layout/ProtectedPage";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "../components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "../components/ui/select";
import { PieChart, BarChart } from "../components/common/Chart";
import { formatCurrency, formatDate } from "../lib/utils";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "../components/ui/table";
import { Badge } from "../components/ui/badge";
import { Receipt, Users, Building2, TrendingUp } from "lucide-react";

const fetchDashboardStats = async (period, departmentId) => {
    const params = new URLSearchParams();
    if (period && period !== "all") params.append("period", period);
    if (departmentId && departmentId !== "all")
        params.append("departmentId", departmentId);

    const response = await fetch(`/api/dashboard/stats?${params}`);
    if (!response.ok) throw new Error("Failed to fetch dashboard stats");
    return response.json();
};

const fetchDepartments = async () => {
    const response = await fetch("/api/departments");
    if (!response.ok) throw new Error("Failed to fetch departments");
    return response.json();
};

const statusColors = {
    CANCELLED: "#ef4444",
    PASS: "#22c55e",
    REVERT: "#f59e0b",
    HOLD: "#6b7280",
};

const statusLabels = {
    CANCELLED: "Cancelled",
    PASS: "Passed",
    REVERT: "Reverted",
    HOLD: "On Hold",
};

export default function Dashboard() {
    const [period, setPeriod] = useState("all");
    const [selectedDepartment, setSelectedDepartment] = useState("all");

    const { data: stats, isLoading: statsLoading } = useQuery({
        queryKey: ["dashboard-stats", period, selectedDepartment],
        queryFn: () => fetchDashboardStats(period, selectedDepartment),
        refetchInterval: 30000, // Refetch every 30 seconds
    });

    const { data: departments } = useQuery({
        queryKey: ["departments"],
        queryFn: fetchDepartments,
    });

    // Prepare pie chart data
    const pieChartData = stats?.chequesByStatus
        ? {
              labels: stats.chequesByStatus.map(
                  (item) => statusLabels[item.status]
              ),
              datasets: [
                  {
                      data: stats.chequesByStatus.map((item) => item.count),
                      backgroundColor: stats.chequesByStatus.map(
                          (item) => statusColors[item.status]
                      ),
                      borderWidth: 2,
                      borderColor: "#ffffff",
                  },
              ],
          }
        : null;

    // Prepare bar chart data for departments
    const barChartData = stats?.departmentStats
        ? {
              labels: stats.departmentStats.map((dept) => dept.name),
              datasets: [
                  {
                      label: "Total Cheques",
                      data: stats.departmentStats.map(
                          (dept) => dept.totalCheques
                      ),
                      backgroundColor: "#3b82f6",
                      borderColor: "#1d4ed8",
                      borderWidth: 1,
                  },
                  {
                      label: "Total Amount",
                      data: stats.departmentStats.map(
                          (dept) => dept.totalAmount / 1000
                      ), // Convert to thousands
                      backgroundColor: "#10b981",
                      borderColor: "#059669",
                      borderWidth: 1,
                      yAxisID: "y1",
                  },
              ],
          }
        : null;

    const barChartOptions = {
        responsive: true,
        plugins: {
            legend: {
                position: "top",
            },
            tooltip: {
                callbacks: {
                    label: function (context) {
                        if (context.dataset.label === "Total Amount") {
                            return `${context.dataset.label}: ₹${(
                                context.parsed.y * 1000
                            ).toLocaleString()}`;
                        }
                        return `${context.dataset.label}: ${context.parsed.y}`;
                    },
                },
            },
        },
        scales: {
            y: {
                type: "linear",
                display: true,
                position: "left",
            },
            y1: {
                type: "linear",
                display: true,
                position: "right",
                grid: {
                    drawOnChartArea: false,
                },
                ticks: {
                    callback: function (value) {
                        return "₹" + (value * 1000).toLocaleString();
                    },
                },
            },
        },
    };

    const getStatusBadge = (status) => {
        const variants = {
            CANCELLED: "destructive",
            PASS: "success",
            REVERT: "warning",
            HOLD: "secondary",
        };
        return (
            <Badge variant={variants[status] || "secondary"}>
                {statusLabels[status]}
            </Badge>
        );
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
                <div className="flex justify-between items-center">
                    <h1 className="text-3xl font-bold">Dashboard</h1>
                    <div className="flex gap-4">
                        <Select
                            value={selectedDepartment}
                            onValueChange={setSelectedDepartment}
                        >
                            <SelectTrigger className="w-48">
                                <SelectValue placeholder="All Departments" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">
                                    All Departments
                                </SelectItem>
                                {departments?.map((dept) => (
                                    <SelectItem key={dept.id} value={dept.id}>
                                        {dept.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select value={period} onValueChange={setPeriod}>
                            <SelectTrigger className="w-32">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Time</SelectItem>
                                <SelectItem value="weekly">
                                    This Week
                                </SelectItem>
                                <SelectItem value="monthly">
                                    This Month
                                </SelectItem>
                                <SelectItem value="yearly">
                                    This Year
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">
                                Total Cheques
                            </CardTitle>
                            <Receipt className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {stats?.summary.totalCheques || 0}
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">
                                Total Amount
                            </CardTitle>
                            <TrendingUp className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {formatCurrency(
                                    stats?.summary.totalAmount || 0
                                )}
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">
                                Departments
                            </CardTitle>
                            <Building2 className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {stats?.departmentStats.length || 0}
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">
                                Active Employees
                            </CardTitle>
                            <Users className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {stats?.departmentStats.reduce(
                                    (sum, dept) => sum + dept.totalCheques,
                                    0
                                ) || 0}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Charts */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {pieChartData && (
                        <PieChart
                            title="Cheques by Status"
                            description="Distribution of cheques by their current status"
                            data={pieChartData}
                        />
                    )}
                    {barChartData && (
                        <BarChart
                            title="Department Overview"
                            description="Cheques and amounts by department"
                            data={barChartData}
                            options={barChartOptions}
                        />
                    )}
                </div>

                {/* Recent Cheques */}
                <Card>
                    <CardHeader>
                        <CardTitle>Recent Cheques</CardTitle>
                        <CardDescription>
                            Latest cheque transactions
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Cheque No</TableHead>
                                    <TableHead>Amount</TableHead>
                                    <TableHead>Payee</TableHead>
                                    <TableHead>Employee</TableHead>
                                    <TableHead>Department</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Issue Date</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {stats?.recentCheques?.map((cheque) => (
                                    <TableRow key={cheque.id}>
                                        <TableCell className="font-medium">
                                            {cheque.chequeNo}
                                        </TableCell>
                                        <TableCell>
                                            {formatCurrency(cheque.amount)}
                                        </TableCell>
                                        <TableCell>
                                            {cheque.payeeName}
                                        </TableCell>
                                        <TableCell>
                                            {cheque.allocatedEmployee.name}
                                        </TableCell>
                                        <TableCell>
                                            {
                                                cheque.allocatedEmployee
                                                    .department.name
                                            }
                                        </TableCell>
                                        <TableCell>
                                            {getStatusBadge(cheque.status)}
                                        </TableCell>
                                        <TableCell>
                                            {formatDate(cheque.issueDate)}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        </ProtectedPage>
    );
}
