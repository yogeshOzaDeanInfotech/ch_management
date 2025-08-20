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
import { Badge } from '../components/ui/badge';
import {
  Building2,
  Edit,
  Trash2,
  Plus,
  RefreshCw,
  Briefcase,
  FileText,
  Calendar,
} from 'lucide-react';
import { formatDate, formatCurrency } from '../lib/utils';

const serviceProviderSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  note: z.string().optional(),
});

const fetchServiceProviders = async (params = {}) => {
  const queryParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      queryParams.append(key, value);
    }
  });
  const response = await fetch(`/api/service-providers?${queryParams}`);
  if (!response.ok) throw new Error('Failed to fetch service providers');
  return response.json();
};

const createServiceProvider = async data => {
  const response = await fetch('/api/service-providers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to create service provider');
  }
  return response.json();
};

const updateServiceProvider = async ({ id, data }) => {
  const response = await fetch(`/api/service-providers/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to update service provider');
  }
  return response.json();
};

const deleteServiceProvider = async id => {
  const response = await fetch(`/api/service-providers/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to delete service provider');
  }
  return response.json();
};

export default function ServiceProviders() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [providerToDelete, setProviderToDelete] = useState(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [viewingProvider, setViewingProvider] = useState(null);

  const queryClient = useQueryClient();

  const [filters, setFilters] = useState({ search: '' });
  const [paginationState, setPaginationState] = useState({ page: 1, pageSize: 10 });

  const { data: serviceProvidersData, isLoading, refetch } = useQuery({
    queryKey: ['service-providers', filters, paginationState],
    queryFn: () => fetchServiceProviders({ ...filters, ...paginationState }),
    placeholderData: prev => prev,
  });

  const createMutation = useMutation({
    mutationFn: createServiceProvider,
    onSuccess: () => {
      queryClient.invalidateQueries(['service-providers']);
      setIsDialogOpen(false);
      reset();
      toast.success('🏢 Service provider created successfully!', {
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
    mutationFn: updateServiceProvider,
    onSuccess: () => {
      queryClient.invalidateQueries(['service-providers']);
      setIsDialogOpen(false);
      setEditingProvider(null);
      reset();
      toast.success('✅ Service provider updated successfully!', {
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
    mutationFn: deleteServiceProvider,
    onSuccess: () => {
      queryClient.invalidateQueries(['service-providers']);
      setDeleteDialogOpen(false);
      setProviderToDelete(null);
      toast.success('🗑️ Service provider deleted successfully!', {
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
    formState: { errors },
  } = useForm({
    resolver: zodResolver(serviceProviderSchema),
  });

  const onSubmit = data => {
    if (editingProvider) {
      updateMutation.mutate({ id: editingProvider.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = provider => {
    setEditingProvider(provider);
    const formData = {
      name: provider.name || '',
      description: provider.description || '',
      note: provider.note || '',
    };
    reset(formData);
    setIsDialogOpen(true);
  };

  const handleDelete = provider => {
    setProviderToDelete(provider);
    setDeleteDialogOpen(true);
  };

  const handleView = provider => {
    setViewingProvider(provider);
    setViewDialogOpen(true);
  };

  const handleAdd = () => {
    setEditingProvider(null);
    reset({
      name: '',
      description: '',
      note: '',
    });
    setIsDialogOpen(true);
  };

  const handleRefresh = () => {
    refetch();
    toast.info('🔄 Data refreshed!', {
      position: 'top-right',
      autoClose: 2000,
    });
  };

  const confirmDelete = () => {
    if (providerToDelete) {
      deleteMutation.mutate(providerToDelete.id);
    }
  };

  const columns = [
    {
      header: 'Service Provider',
      key: 'name',
      render: provider => (
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center">
            <Building2 className="h-6 w-6 text-white" />
          </div>
          <div>
            <div className="font-semibold text-gray-900">{provider.name}</div>
            <div className="text-sm text-gray-500">{provider.description || 'No description'}</div>
          </div>
        </div>
      ),
    },
    {
      header: 'Description',
      key: 'description',
      render: provider => (
        <div className="space-y-1">
          <div className="text-sm text-gray-900">
            {provider.description || 'No description provided'}
          </div>
        </div>
      ),
    },
    {
      header: 'Notes',
      key: 'note',
      render: provider => (
        <div className="space-y-1">
          <div className="text-sm text-gray-600">{provider.note || 'No notes'}</div>
        </div>
      ),
    },
    {
      header: 'Amount Paid',
      key: 'totalAmount',
      render: provider => (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
              <span className="text-xs font-bold text-green-600">₹</span>
            </div>
            <div>
              <div className="text-sm font-semibold text-green-600">
                {formatCurrency(provider.totalAmount || 0)}
              </div>
              <div className="text-xs text-gray-500">
                {provider.chequeCount || 0} {provider.chequeCount === 1 ? 'cheque' : 'cheques'}{' '}
                completed
              </div>
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'Created',
      key: 'createdAt',
      render: provider => (
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-gray-500" />
          <div>
            <div className="text-sm font-medium text-gray-900">
              {formatDate(provider.createdAt)}
            </div>
            <div className="text-xs text-gray-500">
              {Math.floor((new Date() - new Date(provider.createdAt)) / (1000 * 60 * 60 * 24))} days
              ago
            </div>
          </div>
        </div>
      ),
    },
  ];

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
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
        <div className="container mx-auto px-4 py-8">
          <DataTable
            title="Service Providers"
            description="Manage service providers and their details"
            data={serviceProvidersData?.serviceProviders || []}
            columns={columns}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onView={handleView}
            onRowClick={handleView}
            onAdd={handleAdd}
            onRefresh={handleRefresh}
            loading={isLoading}
            searchable={true}
            onSearchChange={value => {
              setFilters(prev => ({ ...prev, search: value }));
              setPaginationState(prev => ({ ...prev, page: 1 }));
            }}
            sortable={true}
            paginated={true}
            pagination={serviceProvidersData?.pagination}
            onPageChange={page => setPaginationState(prev => ({ ...prev, page }))}
            onPageSizeChange={pageSize => setPaginationState({ page: 1, pageSize })}
            emptyMessage="No service providers found. Create your first service provider to get started!"
            className="shadow-xl"
          />

          <FormDialog
            open={isDialogOpen}
            onOpenChange={setIsDialogOpen}
            title={editingProvider ? 'Edit Service Provider' : 'Create New Service Provider'}
            description={
              editingProvider
                ? 'Update the service provider information below'
                : 'Add a new service provider to the system'
            }
            onSubmit={handleSubmit(onSubmit)}
            onCancel={() => {
              setIsDialogOpen(false);
              setEditingProvider(null);
              reset();
            }}
            submitLabel={editingProvider ? 'Update Service Provider' : 'Create Service Provider'}
            isLoading={createMutation.isLoading || updateMutation.isLoading}
            isEdit={!!editingProvider}
            size="lg"
          >
            <FormSection
              title="Basic Information"
              description="Service provider details and identification"
            >
              <FormField
                label="Name"
                name="name"
                type="text"
                placeholder="Enter service provider name"
                register={register}
                error={errors.name}
                required={true}
                icon={Building2}
                description="The name of the service provider"
              />
            </FormSection>

            <FormSection
              title="Additional Details"
              description="Description and notes about the service provider"
            >
              <FormField
                label="Description"
                name="description"
                type="textarea"
                placeholder="Enter service provider description"
                register={register}
                error={errors.description}
                icon={Briefcase}
                description="Brief description of services provided"
              />
              <FormField
                label="Notes"
                name="note"
                type="textarea"
                placeholder="Enter additional notes"
                register={register}
                error={errors.note}
                icon={FileText}
                description="Any additional notes or comments"
              />
            </FormSection>
          </FormDialog>

          <ConfirmDialog
            open={deleteDialogOpen}
            onOpenChange={setDeleteDialogOpen}
            title="Delete Service Provider"
            description={
              providerToDelete
                ? `Are you sure you want to delete service provider "${providerToDelete.name}"? This action cannot be undone and will permanently remove all associated data.`
                : 'Are you sure you want to delete this service provider?'
            }
            onConfirm={confirmDelete}
            onCancel={() => {
              setDeleteDialogOpen(false);
              setProviderToDelete(null);
            }}
            confirmLabel="Delete Service Provider"
            cancelLabel="Cancel"
            isLoading={deleteMutation.isLoading}
            variant="destructive"
            icon={Trash2}
          />

          {/* View Service Provider Dialog */}
          <FormDialog
            open={viewDialogOpen}
            onOpenChange={setViewDialogOpen}
            title={`Service Provider Details - ${viewingProvider?.name}`}
            description="View service provider information and details"
            onSubmit={() => setViewDialogOpen(false)}
            isLoading={false}
            isEdit={false}
            isView={true}
            size="lg"
          >
            {viewingProvider && (
              <div className="space-y-6">
                {/* Section 1: Basic Information */}
                <FormSection
                  title="🏢 Basic Information"
                  description="Service provider details and identification"
                >
                  <div className="space-y-6">
                    {/* Provider Details */}
                    <div className="grid grid-cols-1 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Name</label>
                        <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                          <Building2 className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-900 font-semibold">{viewingProvider.name}</span>
                        </div>
                      </div>
                    </div>

                    {/* Description */}
                    <div className="grid grid-cols-1 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Description</label>
                        <div className="mt-1 p-3 bg-gray-50 rounded-md">
                          <span className="text-gray-900">
                            {viewingProvider.description || 'No description provided'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Notes */}
                    {viewingProvider.note && (
                      <div className="grid grid-cols-1 gap-4">
                        <div>
                          <label className="text-sm font-medium text-gray-700">Notes</label>
                          <div className="mt-1 p-3 bg-gray-50 rounded-md">
                            <span className="text-gray-900">{viewingProvider.note}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </FormSection>

                {/* Section 2: Financial Information */}
                <FormSection
                  title="💰 Financial Information"
                  description="Payment details and statistics"
                >
                  <div className="space-y-6">
                    {/* Amount Paid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Total Amount Paid</label>
                        <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                          <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                            <span className="text-xs font-bold text-green-600">₹</span>
                          </div>
                          <span className="text-gray-900 font-semibold">
                            {formatCurrency(viewingProvider.totalAmount || 0)}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label className="text-sm font-medium text-gray-700">Cheques Completed</label>
                        <div className="mt-1 p-3 bg-gray-50 rounded-md">
                          <span className="text-gray-900">
                            {viewingProvider.chequeCount || 0} {viewingProvider.chequeCount === 1 ? 'cheque' : 'cheques'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </FormSection>

                {/* Section 3: Timestamps */}
                <FormSection
                  title="📅 Timestamps"
                  description="Creation and update information"
                >
                  <div className="space-y-6">
                    {/* Created Date */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Created Date</label>
                        <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                          <Calendar className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-900">{formatDate(viewingProvider.createdAt)}</span>
                        </div>
                      </div>

                      <div>
                        <label className="text-sm font-medium text-gray-700">Last Updated</label>
                        <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                          <Calendar className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-900">{formatDate(viewingProvider.updatedAt)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </FormSection>
              </div>
            )}
          </FormDialog>
        </div>
      </div>
    </ProtectedPage>
  );
}
