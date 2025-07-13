import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "react-toastify";
import ProtectedPage from "../components/layout/ProtectedPage";
import DataTable from "../components/common/DataTable";
import { FormDialog, ConfirmDialog } from "../components/forms/enhanced-dialog";
import { FormField, FormSection } from "../components/forms/form-field";
import { Badge } from "../components/ui/badge";
import {
    Receipt,
    DollarSign,
    User,
    Building2,
    Calendar,
    CheckCircle,
    XCircle,
    Clock,
    RotateCcw,
    Trash2,
    RefreshCw,
    Image,
    CreditCard,
} from "lucide-react";
import { formatDate, formatCurrency } from "../lib/utils";

const chequeSchema = z.object({
    chequeNo: z.string().min(1, "Cheque number is required"),
    amount: z
        .string()
        .min(1, "Amount is required")
        .refine(
            (val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0,
            "Amount must be a positive number"
        ),
    payeeName: z.string().min(1, "Payee name is required"),
    bankName: z.string().min(1, "Bank name is required"),
    issueDate: z.string().min(1, "Issue date is required"),
    status: z.enum(["CANCELLED", "PASS", "REVERT", "HOLD"]),
    allocatedEmployeeId: z.string().min(1, "Employee is required"),
    imageUrl: z.string().optional(),
});

const fetchCheques = async () => {
    const response = await fetch("/api/cheques");
    if (!response.ok) throw new Error("Failed to fetch cheques");
    return response.json();
};

const fetchEmployees = async () => {
    const response = await fetch("/api/employees");
    if (!response.ok) throw new Error("Failed to fetch employees");
    return response.json();
};

const createCheque = async (data) => {
    const response = await fetch("/api/cheques", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to create cheque");
    }
    return response.json();
};

const updateCheque = async ({ id, data }) => {
    const response = await fetch(`/api/cheques/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update cheque");
    }
    return response.json();
};

const deleteCheque = async (id) => {
    const response = await fetch(`/api/cheques/${id}`, {
        method: "DELETE",
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to delete cheque");
    }
    return response.json();
};

const statusLabels = {
    CANCELLED: "Cancelled",
    PASS: "Passed",
    REVERT: "Reverted",
    HOLD: "On Hold",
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

export default function Cheques() {
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingCheque, setEditingCheque] = useState(null);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [chequeToDelete, setChequeToDelete] = useState(null);

    const queryClient = useQueryClient();

    const {
        data: cheques,
        isLoading,
        refetch,
    } = useQuery({
        queryKey: ["cheques"],
        queryFn: fetchCheques,
    });

    const { data: employees } = useQuery({
        queryKey: ["employees"],
        queryFn: fetchEmployees,
    });

    const createMutation = useMutation({
        mutationFn: createCheque,
        onSuccess: () => {
            queryClient.invalidateQueries(["cheques"]);
            queryClient.invalidateQueries(["dashboard-stats"]);
            setIsDialogOpen(false);
            reset();
            toast.success("💰 Cheque created successfully!", {
                position: "top-right",
                autoClose: 3000,
            });
        },
        onError: (error) => {
            toast.error(`❌ ${error.message}`, {
                position: "top-right",
                autoClose: 5000,
            });
        },
    });

    const updateMutation = useMutation({
        mutationFn: updateCheque,
        onSuccess: () => {
            queryClient.invalidateQueries(["cheques"]);
            queryClient.invalidateQueries(["dashboard-stats"]);
            setIsDialogOpen(false);
            setEditingCheque(null);
            reset();
            toast.success("✅ Cheque updated successfully!", {
                position: "top-right",
                autoClose: 3000,
            });
        },
        onError: (error) => {
            toast.error(`❌ ${error.message}`, {
                position: "top-right",
                autoClose: 5000,
            });
        },
    });

    const deleteMutation = useMutation({
        mutationFn: deleteCheque,
        onSuccess: () => {
            queryClient.invalidateQueries(["cheques"]);
            queryClient.invalidateQueries(["dashboard-stats"]);
            setDeleteDialogOpen(false);
            setChequeToDelete(null);
            toast.success("🗑️ Cheque deleted successfully!", {
                position: "top-right",
                autoClose: 3000,
            });
        },
        onError: (error) => {
            toast.error(`❌ ${error.message}`, {
                position: "top-right",
                autoClose: 5000,
            });
        },
    });

    const {
        register,
        handleSubmit,
        reset,
        setValue,
        watch,
        control,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(chequeSchema),
    });

    const watchedEmployeeId = watch("allocatedEmployeeId");
    const watchedStatus = watch("status");
    const watchedChequeNo = watch("chequeNo");
    const watchedAmount = watch("amount");

    const onSubmit = (data) => {
        const submitData = {
            ...data,
            amount: parseFloat(data.amount),
            imageUrl: data.imageUrl || null,
        };

        if (editingCheque) {
            updateMutation.mutate({ id: editingCheque.id, data: submitData });
        } else {
            createMutation.mutate(submitData);
        }
    };

    const handleEdit = (cheque) => {
        setEditingCheque(cheque);
        const formData = {
            chequeNo: cheque.chequeNo || "",
            amount: cheque.amount?.toString() || "",
            payeeName: cheque.payeeName || "",
            bankName: cheque.bankName || "",
            issueDate: cheque.issueDate
                ? new Date(cheque.issueDate).toISOString().split("T")[0]
                : "",
            status: cheque.status || "HOLD",
            allocatedEmployeeId: cheque.allocatedEmployeeId || "",
            imageUrl: cheque.imageUrl || "",
        };
        reset(formData);
        setIsDialogOpen(true);
    };

    const handleDelete = (cheque) => {
        setChequeToDelete(cheque);
        setDeleteDialogOpen(true);
    };

    const handleAdd = () => {
        setEditingCheque(null);
        reset({
            chequeNo: "",
            amount: "",
            payeeName: "",
            bankName: "",
            issueDate: "",
            status: "HOLD",
            allocatedEmployeeId: "",
            imageUrl: "",
        });
        setIsDialogOpen(true);
    };

    const handleRefresh = () => {
        refetch();
        toast.info("🔄 Data refreshed!", {
            position: "top-right",
            autoClose: 2000,
        });
    };

    const confirmDelete = () => {
        if (chequeToDelete) {
            deleteMutation.mutate(chequeToDelete.id);
        }
    };

    const columns = [
        {
            header: "Cheque Details",
            key: "chequeNo",
            render: (cheque) => (
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg flex items-center justify-center">
                        <Receipt className="h-6 w-6 text-white" />
                    </div>
                    <div>
                        <div className="font-semibold text-gray-900">
                            {cheque.chequeNo}
                        </div>
                        <div className="text-sm text-gray-500 flex items-center gap-1">
                            <DollarSign className="h-3 w-3" />
                            {formatCurrency(cheque.amount)}
                        </div>
                    </div>
                </div>
            ),
        },
        {
            header: "Payee & Bank",
            key: "payeeName",
            render: (cheque) => (
                <div className="space-y-1">
                    <div className="font-medium text-gray-900">
                        {cheque.payeeName}
                    </div>
                    <div className="text-sm text-gray-500 flex items-center gap-1">
                        <Building2 className="h-3 w-3" />
                        {cheque.bankName}
                    </div>
                </div>
            ),
        },
        {
            header: "Assigned Employee",
            key: "allocatedEmployee",
            render: (cheque) => (
                <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-gray-500" />
                    <div>
                        <div className="font-medium text-gray-900">
                            {cheque.allocatedEmployee?.name || "Unassigned"}
                        </div>
                        <div className="text-sm text-gray-500">
                            {cheque.allocatedEmployee?.department?.name ||
                                "No Department"}
                        </div>
                    </div>
                </div>
            ),
        },
        {
            header: "Status",
            key: "status",
            render: (cheque) => {
                const statusIcons = {
                    PASS: <CheckCircle className="h-4 w-4 text-green-600" />,
                    CANCELLED: <XCircle className="h-4 w-4 text-red-600" />,
                    HOLD: <Clock className="h-4 w-4 text-gray-600" />,
                    REVERT: <RotateCcw className="h-4 w-4 text-yellow-600" />,
                };

                const statusColors = {
                    PASS: "bg-green-50 text-green-700 border-green-200",
                    CANCELLED: "bg-red-50 text-red-700 border-red-200",
                    HOLD: "bg-gray-50 text-gray-700 border-gray-200",
                    REVERT: "bg-yellow-50 text-yellow-700 border-yellow-200",
                };

                return (
                    <div
                        className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium border ${
                            statusColors[cheque.status]
                        }`}
                    >
                        {statusIcons[cheque.status]}
                        {statusLabels[cheque.status]}
                    </div>
                );
            },
        },
        {
            header: "Issue Date",
            key: "issueDate",
            render: (cheque) => (
                <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-gray-500" />
                    <div>
                        <div className="text-sm font-medium text-gray-900">
                            {formatDate(cheque.issueDate)}
                        </div>
                        <div className="text-xs text-gray-500">
                            {Math.floor(
                                (new Date() - new Date(cheque.issueDate)) /
                                    (1000 * 60 * 60 * 24)
                            )}{" "}
                            days ago
                        </div>
                    </div>
                </div>
            ),
        },
    ];

    const statusOptions = [
        {
            value: "HOLD",
            label: "On Hold",
            icon: Clock,
            description: "Cheque is pending processing",
        },
        {
            value: "PASS",
            label: "Passed",
            icon: CheckCircle,
            description: "Cheque has been processed successfully",
        },
        {
            value: "REVERT",
            label: "Reverted",
            icon: RotateCcw,
            description: "Cheque has been reverted",
        },
        {
            value: "CANCELLED",
            label: "Cancelled",
            icon: XCircle,
            description: "Cheque has been cancelled",
        },
    ];

    const employeeOptions =
        employees?.map((emp) => ({
            value: emp.id,
            label: emp.name,
            description: emp.department?.name || "No Department",
            icon: User,
        })) || [];

    // Group employees by department
    const employeesByDepartment = employees?.reduce((acc, emp) => {
        const deptName = emp.department?.name || "No Department";
        if (!acc[deptName]) {
            acc[deptName] = [];
        }
        acc[deptName].push(emp);
        return acc;
    }, {});

    if (isLoading) {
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
            <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
                <div className="container mx-auto px-4 py-8">
                    <div className="mb-8">
                        <h1 className="text-4xl font-bold text-gray-800 mb-2">
                            Cheque Management
                        </h1>
                        <p className="text-gray-600 text-lg">
                            Track and manage financial cheques with
                            comprehensive status monitoring
                        </p>
                    </div>

                    <DataTable
                        title="Cheques"
                        description="Comprehensive cheque tracking and status management"
                        data={cheques || []}
                        columns={columns}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                        onAdd={handleAdd}
                        onRefresh={handleRefresh}
                        loading={isLoading}
                        searchable={true}
                        sortable={true}
                        paginated={true}
                        pageSize={10}
                        emptyMessage="No cheques found. Create your first cheque to get started!"
                        className="shadow-xl"
                    />

                    <FormDialog
                        open={isDialogOpen}
                        onOpenChange={setIsDialogOpen}
                        title={
                            editingCheque ? "Edit Cheque" : "Create New Cheque"
                        }
                        description={
                            editingCheque
                                ? "Update the cheque information below"
                                : "Add a new cheque to the system"
                        }
                        onSubmit={handleSubmit(onSubmit)}
                        onCancel={() => {
                            setIsDialogOpen(false);
                            setEditingCheque(null);
                            reset();
                        }}
                        submitLabel={
                            editingCheque ? "Update Cheque" : "Create Cheque"
                        }
                        isLoading={
                            createMutation.isLoading || updateMutation.isLoading
                        }
                        isEdit={!!editingCheque}
                        size="lg"
                    >
                        <FormSection
                            title="Cheque Information"
                            description="Basic cheque details and identification"
                        >
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FormField
                                    label="Cheque Number"
                                    name="chequeNo"
                                    type="text"
                                    placeholder="Enter cheque number"
                                    register={register}
                                    error={errors.chequeNo}
                                    required={true}
                                    value={watchedChequeNo}
                                    icon={Receipt}
                                />
                                <FormField
                                    label="Amount"
                                    name="amount"
                                    type="number"
                                    placeholder="Enter amount"
                                    register={register}
                                    error={errors.amount}
                                    required={true}
                                    value={watchedAmount}
                                    icon={DollarSign}
                                    description="Enter the cheque amount in your local currency"
                                />
                            </div>
                        </FormSection>

                        <FormSection
                            title="Payee & Bank Details"
                            description="Information about the recipient and bank"
                        >
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FormField
                                    label="Payee Name"
                                    name="payeeName"
                                    type="text"
                                    placeholder="Enter payee name"
                                    register={register}
                                    error={errors.payeeName}
                                    required={true}
                                    icon={User}
                                />
                                <FormField
                                    label="Bank Name"
                                    name="bankName"
                                    type="text"
                                    placeholder="Enter bank name"
                                    register={register}
                                    error={errors.bankName}
                                    required={true}
                                    icon={Building2}
                                />
                            </div>
                        </FormSection>

                        <FormSection
                            title="Processing Details"
                            description="Status and assignment information"
                        >
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FormField
                                    label="Issue Date"
                                    name="issueDate"
                                    type="date"
                                    register={register}
                                    error={errors.issueDate}
                                    required={true}
                                    icon={Calendar}
                                />
                                <FormField
                                    label="Status"
                                    name="status"
                                    type="select"
                                    placeholder="Select status"
                                    control={control}
                                    options={statusOptions}
                                    error={errors.status}
                                    required={true}
                                    icon={CheckCircle}
                                    className="w-full"
                                />
                                <div className="md:col-span-2">
                                    <FormField
                                        label="Assigned Employee"
                                        name="allocatedEmployeeId"
                                        type="select"
                                        placeholder="Select employee"
                                        control={control}
                                        options={employeeOptions}
                                        error={errors.allocatedEmployeeId}
                                        required={true}
                                        icon={User}
                                        description="Choose the employee responsible for this cheque"
                                        className="min-w-full"
                                    />
                                </div>
                            </div>
                        </FormSection>

                        <FormSection
                            title="Additional Information"
                            description="Optional details and attachments"
                        >
                            <FormField
                                label="Image URL"
                                name="imageUrl"
                                type="url"
                                placeholder="Enter image URL (optional)"
                                register={register}
                                error={errors.imageUrl}
                                icon={Image}
                                description="Link to cheque image or document"
                            />
                        </FormSection>
                    </FormDialog>

                    <ConfirmDialog
                        open={deleteDialogOpen}
                        onOpenChange={setDeleteDialogOpen}
                        title="Delete Cheque"
                        description={
                            chequeToDelete
                                ? `Are you sure you want to delete cheque "${chequeToDelete.chequeNo}"? This action cannot be undone and will permanently remove all associated data.`
                                : "Are you sure you want to delete this cheque?"
                        }
                        onConfirm={confirmDelete}
                        onCancel={() => {
                            setDeleteDialogOpen(false);
                            setChequeToDelete(null);
                        }}
                        confirmLabel="Delete Cheque"
                        cancelLabel="Cancel"
                        isLoading={deleteMutation.isLoading}
                        variant="destructive"
                        icon={Trash2}
                    />
                </div>
            </div>
        </ProtectedPage>
    );
}
