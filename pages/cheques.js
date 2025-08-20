import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'react-toastify';
import ProtectedPage from '../components/layout/ProtectedPage';
import DataTable from '../components/common/DataTable';
import { FormDialog, ConfirmDialog } from '../components/forms/enhanced-dialog';
import { FormField, FormSection } from '../components/forms/form-field';
import { BulkChequeDialog } from '../components/forms/bulk-cheque-dialog';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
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
  AlertCircle,
  Plus,
  Download,
} from 'lucide-react';
import { formatDate, formatCurrency } from '../lib/utils';
import { useSession } from 'next-auth/react';

const chequeSchema = z
  .object({
    chequeNo: z.string().min(1, 'Cheque number is required'),
    amount: z
      .string()
      .min(1, 'Amount is required')
      .refine(
        val => !isNaN(parseFloat(val)) && parseFloat(val) > 0,
        'Amount must be a positive number'
      ),
    issueDate: z.string().min(1, 'Issue date is required'),
    status: z.enum(['NEW', 'CANCELLED', 'PASS', 'REVERT', 'HOLD']),
    allocatedStudentId: z.string().min(1, 'Student is required'),
    serviceProviderId: z.string().optional(),
    depositDate: z.string().optional(),
    rejectionReason: z.string().optional(),
    additionalNotes: z.string().optional(),
    imageUrl: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    // Check if rejection reason is required based on status
    if (
      (data.status === 'REVERT' || data.status === 'CANCELLED') &&
      (!data.rejectionReason || data.rejectionReason.trim() === '')
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Rejection reason is required when status is Reverted or Cancelled',
        path: ['rejectionReason'],
      });
    }
  });

const fetchCheques = async (params = {}) => {
  const queryParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      queryParams.append(key, value);
    }
  });
  const response = await fetch(`/api/cheques?${queryParams}`);
  if (!response.ok) throw new Error('Failed to fetch cheques');
  return response.json();
};

const fetchStudents = async () => {
  const response = await fetch('/api/students?page=1&pageSize=1000');
  if (!response.ok) throw new Error('Failed to fetch students');
  const data = await response.json();
  // Support both old array shape and new paginated shape
  return Array.isArray(data) ? data : data.students;
};

const createCheque = async data => {
  const response = await fetch('/api/cheques', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to create cheque');
  }
  return response.json();
};

const updateCheque = async ({ id, data }) => {
  const response = await fetch(`/api/cheques/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to update cheque');
  }
  return response.json();
};

const deleteCheque = async id => {
  const response = await fetch(`/api/cheques/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to delete cheque');
  }
  return response.json();
};

const statusLabels = {
  NEW: 'New',
  CANCELLED: 'Cancelled',
  PASS: 'Passed',
  REVERT: 'Reverted',
  HOLD: 'On Hold',
};

const getStatusBadge = status => {
  const variants = {
    NEW: 'default',
    CANCELLED: 'destructive',
    PASS: 'success',
    REVERT: 'warning',
    HOLD: 'secondary',
  };
  return <Badge variant={variants[status] || 'secondary'}>{statusLabels[status]}</Badge>;
};

export default function Cheques() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCheque, setEditingCheque] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [chequeToDelete, setChequeToDelete] = useState(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [viewingCheque, setViewingCheque] = useState(null);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);

  const queryClient = useQueryClient();
  const { data: session } = useSession();

  const [filters, setFilters] = useState({ search: '' });
  const [paginationState, setPaginationState] = useState({ page: 1, pageSize: 10 });

  const { data: chequesData, isLoading, refetch } = useQuery({
    queryKey: ['cheques', filters, paginationState],
    queryFn: () => fetchCheques({ ...filters, ...paginationState }),
    placeholderData: prev => prev,
  });

  const { data: students } = useQuery({
    queryKey: ['students'],
    queryFn: fetchStudents,
  });

  const { data: departments } = useQuery({
    queryKey: ['departments'],
    queryFn: async () => {
      const response = await fetch('/api/departments?page=1&pageSize=1000');
      if (!response.ok) throw new Error('Failed to fetch departments');
      const data = await response.json();
      return Array.isArray(data) ? data : data.departments;
    },
  });

  const { data: serviceProviders } = useQuery({
    queryKey: ['service-providers'],
    queryFn: async () => {
      const response = await fetch('/api/service-providers?page=1&pageSize=1000');
      if (!response.ok) throw new Error('Failed to fetch service providers');
      const data = await response.json();
      return Array.isArray(data) ? data : data.serviceProviders;
    },
  });

  const createMutation = useMutation({
    mutationFn: createCheque,
    onSuccess: () => {
      queryClient.invalidateQueries(['cheques']);
      queryClient.invalidateQueries(['dashboard-stats']);
      setIsDialogOpen(false);
      reset();
      toast.success('💰 Cheque created successfully!', {
        position: 'top-right',
        autoClose: 3000,
      });
    },
    onError: error => {
      toast.error(`❌ ${error.message}`, {
        position: 'top-right',
        autoClose: 5000,
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: updateCheque,
    onSuccess: () => {
      queryClient.invalidateQueries(['cheques']);
      queryClient.invalidateQueries(['dashboard-stats']);
      setIsDialogOpen(false);
      setEditingCheque(null);
      reset();
      toast.success('✅ Cheque updated successfully!', {
        position: 'top-right',
        autoClose: 3000,
      });
    },
    onError: error => {
      toast.error(`❌ ${error.message}`, {
        position: 'top-right',
        autoClose: 5000,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCheque,
    onSuccess: () => {
      queryClient.invalidateQueries(['cheques']);
      queryClient.invalidateQueries(['dashboard-stats']);
      setDeleteDialogOpen(false);
      setChequeToDelete(null);
      toast.success('🗑️ Cheque deleted successfully!', {
        position: 'top-right',
        autoClose: 3000,
      });
    },
    onError: error => {
      toast.error(`❌ ${error.message}`, {
        position: 'top-right',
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

  const watchedStudentId = watch('allocatedStudentId');
  const watchedStatus = watch('status');
  const watchedChequeNo = watch('chequeNo');
  const watchedAmount = watch('amount');
  const watchedServiceProviderId = watch('serviceProviderId');

  const onSubmit = data => {
    const submitData = {
      ...data,
      amount: parseFloat(data.amount),
      serviceProviderId: data.serviceProviderId || null,
      depositDate: data.depositDate || null,
      rejectionReason: data.rejectionReason || null,
      additionalNotes: data.additionalNotes || null,
      imageUrl: data.imageUrl || null,
    };

    if (editingCheque) {
      updateMutation.mutate({ id: editingCheque.id, data: submitData });
    } else {
      createMutation.mutate(submitData);
    }
  };

  const handleEdit = cheque => {
    setEditingCheque(cheque);
    const formData = {
      chequeNo: cheque.chequeNo || '',
      amount: cheque.amount?.toString() || '',
      issueDate: cheque.issueDate ? new Date(cheque.issueDate).toISOString().split('T')[0] : '',
      status: cheque.status || 'NEW',
      allocatedStudentId: cheque.allocatedStudentId || '',
      serviceProviderId: cheque.serviceProviderId || '',
      depositDate: cheque.depositDate
        ? new Date(cheque.depositDate).toISOString().split('T')[0]
        : '',
      rejectionReason: cheque.rejectionReason || '',
      additionalNotes: cheque.additionalNotes || '',
      imageUrl: cheque.imageUrl || '',
    };
    reset(formData);
    setIsDialogOpen(true);
  };

  const handleDelete = cheque => {
    setChequeToDelete(cheque);
    setDeleteDialogOpen(true);
  };

  const handleView = cheque => {
    setViewingCheque(cheque);
    setViewDialogOpen(true);
  };

  const handleAdd = () => {
    setEditingCheque(null);
    reset({
      chequeNo: '',
      amount: '',
      issueDate: '',
      status: 'NEW',
      allocatedStudentId: '',
      serviceProviderId: '',
      depositDate: '',
      rejectionReason: '',
      additionalNotes: '',
      imageUrl: '',
    });
    setIsDialogOpen(true);
  };

  const handleBulkAdd = () => {
    setEditingCheque(null);
    reset({
      chequeNo: '',
      amount: '',
      issueDate: '',
      status: 'HOLD',
      allocatedStudentId: '',
      imageUrl: '',
    });
    setBulkDialogOpen(true);
  };

  const handleBulkSubmit = data => {
    // Create all cheques in parallel
    const promises = data.cheques.map(cheque =>
      createCheque({
        ...cheque,
        allocatedStudentId: data.studentId,
      })
    );

    Promise.all(promises)
      .then(() => {
        queryClient.invalidateQueries(['cheques']);
        queryClient.invalidateQueries(['dashboard-stats']);
        setBulkDialogOpen(false);
        // Reset the main form as well
        reset({
          chequeNo: '',
          amount: '',
          issueDate: '',
          status: 'NEW',
          allocatedStudentId: '',
          imageUrl: '',
        });
        toast.success(`✅ Successfully created ${data.cheques.length} cheques!`, {
          position: 'top-right',
          autoClose: 3000,
        });
      })
      .catch(error => {
        toast.error(`❌ Error creating cheques: ${error.message}`, {
          position: 'top-right',
          autoClose: 5000,
        });
      });
  };

  const handleRefresh = () => {
    refetch();
    toast.info('🔄 Data refreshed!', {
      position: 'top-right',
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
      header: 'Cheque Details',
      key: 'chequeNo',
      render: cheque => (
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg flex items-center justify-center">
            <Receipt className="h-6 w-6 text-white" />
          </div>
          <div>
            <div className="font-semibold text-gray-900">{cheque.chequeNo}</div>
            <div className="text-sm text-gray-500 flex items-center gap-1">
              <DollarSign className="h-3 w-3" />
              {formatCurrency(cheque.amount)}
            </div>
          </div>
        </div>
      ),
    },

    {
      header: 'Assigned Student',
      key: 'allocatedStudent',
      render: cheque => (
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-gray-500" />
          <div>
            <div className="font-medium text-gray-900">
              {cheque.allocatedStudent?.name || 'Unassigned'}
            </div>
            <div className="text-sm text-gray-500">
              {cheque.allocatedStudent?.department?.name || 'No Department'}
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'Service Provider',
      key: 'serviceProvider',
      render: cheque => (
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-gray-500" />
          <div>
            <div className="font-medium text-gray-900">
              {cheque.serviceProvider?.name || 'Not Assigned'}
            </div>
            <div className="text-sm text-gray-500">
              {cheque.serviceProvider?.description || 'No description'}
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'Status',
      key: 'status',
      render: cheque => {
        const statusIcons = {
          NEW: <Plus className="h-4 w-4 text-blue-600" />,
          PASS: <CheckCircle className="h-4 w-4 text-green-600" />,
          CANCELLED: <XCircle className="h-4 w-4 text-red-600" />,
          HOLD: <Clock className="h-4 w-4 text-gray-600" />,
          REVERT: <RotateCcw className="h-4 w-4 text-yellow-600" />,
        };

        const statusColors = {
          NEW: 'bg-blue-50 text-blue-700 border-blue-200',
          PASS: 'bg-green-50 text-green-700 border-green-200',
          CANCELLED: 'bg-red-50 text-red-700 border-red-200',
          HOLD: 'bg-gray-50 text-gray-700 border-gray-200',
          REVERT: 'bg-yellow-50 text-yellow-700 border-yellow-200',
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
      header: 'Issue Date',
      key: 'issueDate',
      render: cheque => (
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-gray-500" />
          <div>
            <div className="text-sm font-medium text-gray-900">{formatDate(cheque.issueDate)}</div>
            <div className="text-xs text-gray-500">
              {Math.floor((new Date() - new Date(cheque.issueDate)) / (1000 * 60 * 60 * 24))} days
              ago
            </div>
          </div>
        </div>
      ),
    },
  ];

  const statusOptions = [
    {
      value: 'NEW',
      label: 'New',
      icon: Plus,
      description: 'Newly created cheque',
    },
    {
      value: 'HOLD',
      label: 'On Hold',
      icon: Clock,
      description: 'Cheque is pending processing',
    },
    {
      value: 'PASS',
      label: 'Passed',
      icon: CheckCircle,
      description: 'Cheque has been processed successfully',
    },
    {
      value: 'REVERT',
      label: 'Reverted',
      icon: RotateCcw,
      description: 'Cheque has been reverted',
    },
    {
      value: 'CANCELLED',
      label: 'Cancelled',
      icon: XCircle,
      description: 'Cheque has been cancelled',
    },
  ];

  const studentOptions =
    students?.map(emp => ({
      value: emp.id,
      label: emp.name,
      description: emp.department?.name || 'No Department',
      icon: User,
    })) || [];

  const serviceProviderOptions =
    serviceProviders?.map(provider => ({
      value: provider.id,
      label: provider.name,
      description: provider.description || 'No description',
      icon: Building2,
    })) || [];

  // Group students by department
  const studentsByDepartment = students?.reduce((acc, emp) => {
    const deptName = emp.department?.name || 'No Department';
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
          <DataTable
            title="Cheques"
            description="cheque tracking and status"
            data={chequesData?.cheques || []}
            columns={columns}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onView={handleView}
            onRowClick={handleView}
            onBulkAdd={handleBulkAdd}
            onRefresh={handleRefresh}
            loading={isLoading}
            searchable={true}
            onSearchChange={value => {
              setFilters(prev => ({ ...prev, search: value }));
              setPaginationState(prev => ({ ...prev, page: 1 }));
            }}
            sortable={true}
            paginated={true}
            pagination={chequesData?.pagination}
            onPageChange={page => setPaginationState(prev => ({ ...prev, page }))}
            onPageSizeChange={pageSize => setPaginationState({ page: 1, pageSize })}
            emptyMessage="No cheques found. Use bulk create to add cheques!"
            className="shadow-xl"
          />

          <FormDialog
            open={isDialogOpen}
            onOpenChange={setIsDialogOpen}
            title={editingCheque ? 'Edit Cheque' : 'Create New Cheque'}
            description={
              editingCheque
                ? 'Update the cheque information below'
                : 'Add a new cheque to the system'
            }
            onSubmit={handleSubmit(onSubmit)}
            onCancel={() => {
              setIsDialogOpen(false);
              setEditingCheque(null);
              reset();
            }}
            submitLabel={editingCheque ? 'Update Cheque' : 'Create Cheque'}
            isLoading={createMutation.isLoading || updateMutation.isLoading}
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
                  disabled={editingCheque && session?.user?.role === 'user' ? false : undefined}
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
                  disabled={editingCheque && session?.user?.role === 'user' ? false : undefined}
                />
              </div>
            </FormSection>

            <FormSection title="Processing Details" description="Status and assignment information">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Issue Date"
                  name="issueDate"
                  type="date"
                  register={register}
                  error={errors.issueDate}
                  required={true}
                  icon={Calendar}
                  disabled={editingCheque && session?.user?.role === 'user' ? false : undefined}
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
                  disabled={editingCheque && session?.user?.role === 'user' ? true : undefined}
                />
                <div className="md:col-span-2">
                  <FormField
                    label="Assigned Student"
                    name="allocatedStudentId"
                    type="select"
                    placeholder="Select student"
                    control={control}
                    options={studentOptions}
                    error={errors.allocatedStudentId}
                    required={true}
                    icon={User}
                    description="Choose the student responsible for this cheque"
                    className="min-w-full"
                    disabled={editingCheque && session?.user?.role === 'user' ? true : undefined}
                  />
                </div>
              </div>
            </FormSection>

            <FormSection
              title="Service Provider"
              description="Service provider assignment and additional details"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Service Provider"
                  name="serviceProviderId"
                  type="select"
                  placeholder="Select service provider (optional)"
                  control={control}
                  options={serviceProviderOptions}
                  error={errors.serviceProviderId}
                  icon={Building2}
                  description="Choose the service provider for this cheque"
                  disabled={editingCheque && session?.user?.role === 'user' ? true : undefined}
                />
                <FormField
                  label="Deposit Date"
                  name="depositDate"
                  type="date"
                  register={register}
                  error={errors.depositDate}
                  icon={Calendar}
                  description="Date when cheque was deposited (optional)"
                  disabled={editingCheque && session?.user?.role === 'user' ? true : undefined}
                />
              </div>
              {editingCheque && (
                <div className="mt-4">
                  <FormField
                    label="Rejection Reason"
                    name="rejectionReason"
                    type="text"
                    placeholder="Enter rejection reason (optional)"
                    register={register}
                    error={errors.rejectionReason}
                    icon={AlertCircle}
                    description={
                      watchedStatus === 'REVERT' || watchedStatus === 'CANCELLED'
                        ? 'Rejection reason is required when status is Reverted or Cancelled'
                        : 'Optional rejection reason for internal reference'
                    }
                    required={watchedStatus === 'REVERT' || watchedStatus === 'CANCELLED'}
                    disabled={editingCheque && session?.user?.role === 'user' ? true : undefined}
                  />
                </div>
              )}
              {editingCheque && (
                <div className="mt-4">
                  <FormField
                    label="Additional Notes"
                    name="additionalNotes"
                    type="textarea"
                    placeholder="Enter any additional notes or comments (optional)"
                    register={register}
                    error={errors.additionalNotes}
                    icon={AlertCircle}
                    description="Optional notes for internal reference"
                    disabled={editingCheque && session?.user?.role === 'user' ? true : undefined}
                  />
                </div>
              )}
            </FormSection>
          </FormDialog>

          <BulkChequeDialog
            open={bulkDialogOpen}
            onOpenChange={setBulkDialogOpen}
            students={students}
            departments={departments}
            onSubmit={handleBulkSubmit}
            isLoading={createMutation.isLoading}
          />

          <ConfirmDialog
            open={deleteDialogOpen}
            onOpenChange={setDeleteDialogOpen}
            title="Delete Cheque"
            description={
              chequeToDelete
                ? `Are you sure you want to delete cheque "${chequeToDelete.chequeNo}"? This action cannot be undone and will permanently remove all associated data.`
                : 'Are you sure you want to delete this cheque?'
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

          {/* View Cheque Dialog */}
          <FormDialog
            open={viewDialogOpen}
            onOpenChange={setViewDialogOpen}
            title={`Cheque Details - ${viewingCheque?.chequeNo}`}
            description="View cheque information and details"
            onSubmit={() => setViewDialogOpen(false)}
            isLoading={false}
            isEdit={false}
            isView={true}
            size="lg"
          >
            {viewingCheque && (
              <div className="space-y-6">
                {/* Section 1: Cheque Information */}
                <FormSection
                  title="💰 Cheque Information"
                  description="Basic cheque details and identification"
                >
                  <div className="space-y-6">
                    {/* Cheque Details */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Cheque Number</label>
                        <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                          <Receipt className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-900 font-mono">{viewingCheque.chequeNo}</span>
                        </div>
                      </div>

                      <div>
                        <label className="text-sm font-medium text-gray-700">Amount</label>
                        <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                          <DollarSign className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-900 font-semibold">{formatCurrency(viewingCheque.amount)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Issue Date and Status */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Issue Date</label>
                        <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                          <Calendar className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-900">{formatDate(viewingCheque.issueDate)}</span>
                        </div>
                      </div>

                      <div>
                        <label className="text-sm font-medium text-gray-700">Status</label>
                        <div className="mt-1 p-3 bg-gray-50 rounded-md">
                          {getStatusBadge(viewingCheque.status)}
                        </div>
                      </div>
                    </div>
                  </div>
                </FormSection>

                {/* Section 2: Assignment Information */}
                <FormSection
                  title="👤 Assignment Information"
                  description="Student and service provider assignment"
                >
                  <div className="space-y-6">
                    {/* Student Assignment */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Assigned Student</label>
                        <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                          <User className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-900">
                            {students?.find(emp => emp.id === viewingCheque.allocatedStudentId)?.name || 'Not assigned'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label className="text-sm font-medium text-gray-700">Service Provider</label>
                        <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                          <Building2 className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-900">
                            {serviceProviders?.find(sp => sp.id === viewingCheque.serviceProviderId)?.name || 'Not assigned'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Deposit Date */}
                    {viewingCheque.depositDate && (
                      <div className="grid grid-cols-1 gap-4">
                        <div>
                          <label className="text-sm font-medium text-gray-700">Deposit Date</label>
                          <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                            <Calendar className="h-4 w-4 text-gray-500" />
                            <span className="text-gray-900">{formatDate(viewingCheque.depositDate)}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </FormSection>

                {/* Section 3: Additional Information */}
                {(viewingCheque.rejectionReason || viewingCheque.additionalNotes) && (
                  <FormSection
                    title="📝 Additional Information"
                    description="Rejection reasons and additional notes"
                  >
                    <div className="space-y-6">
                      {/* Rejection Reason */}
                      {viewingCheque.rejectionReason && (
                        <div className="grid grid-cols-1 gap-4">
                          <div>
                            <label className="text-sm font-medium text-gray-700">Rejection Reason</label>
                            <div className="mt-1 p-3 bg-gray-50 rounded-md">
                              <span className="text-gray-900">{viewingCheque.rejectionReason}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Additional Notes */}
                      {viewingCheque.additionalNotes && (
                        <div className="grid grid-cols-1 gap-4">
                          <div>
                            <label className="text-sm font-medium text-gray-700">Additional Notes</label>
                            <div className="mt-1 p-3 bg-gray-50 rounded-md">
                              <span className="text-gray-900">{viewingCheque.additionalNotes}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </FormSection>
                )}

                {/* Section 4: Cheque Image */}
                {viewingCheque.imageUrl && (
                  <FormSection
                    title="🖼️ Cheque Image"
                    description="Uploaded cheque image"
                  >
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Cheque Image</label>
                        <div className="mt-2">
                          <img
                            src={viewingCheque.imageUrl}
                            alt="Cheque"
                            className="max-w-full h-auto rounded-lg border border-gray-200"
                            style={{ maxHeight: '300px' }}
                          />
                        </div>
                        <div className="mt-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(viewingCheque.imageUrl, '_blank')}
                          >
                            <Download className="h-4 w-4 mr-1" />
                            View Full Size
                          </Button>
                        </div>
                      </div>
                    </div>
                  </FormSection>
                )}
              </div>
            )}
          </FormDialog>
        </div>
      </div>
    </ProtectedPage>
  );
}
