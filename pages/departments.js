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
import { Building2, Users, Calendar, Trash2, RefreshCw } from 'lucide-react';
import { useSession } from 'next-auth/react';

const departmentSchema = z.object({
  name: z.string().min(1, 'Department name is required').max(100, 'Department name is too long'),
});

const fetchDepartments = async (params = {}) => {
  const queryParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      queryParams.append(key, value);
    }
  });
  const response = await fetch(`/api/departments?${queryParams}`);
  if (!response.ok) throw new Error('Failed to fetch departments');
  return response.json();
};

const createDepartment = async data => {
  const response = await fetch('/api/departments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to create department');
  }
  return response.json();
};

const updateDepartment = async ({ id, data }) => {
  const response = await fetch(`/api/departments/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to update department');
  }
  return response.json();
};

const deleteDepartment = async id => {
  const response = await fetch(`/api/departments/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to delete department');
  }
  return response.json();
};

export default function Departments() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [departmentToDelete, setDepartmentToDelete] = useState(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [viewingDepartment, setViewingDepartment] = useState(null);

  const queryClient = useQueryClient();
  const { data: session } = useSession();

  const [filters, setFilters] = useState({ search: '' });
  const [paginationState, setPaginationState] = useState({ page: 1, pageSize: 10 });

  const { data: departmentsData, isLoading, refetch } = useQuery({
    queryKey: ['departments', filters, paginationState],
    queryFn: () => fetchDepartments({ ...filters, ...paginationState }),
    placeholderData: prev => prev,
  });

  const createMutation = useMutation({
    mutationFn: createDepartment,
    onSuccess: () => {
      queryClient.invalidateQueries(['departments']);
      setIsDialogOpen(false);
      reset();
      toast.success('🎉 Department created successfully!', {
        position: 'top-right',
        autoClose: 3000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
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
    mutationFn: updateDepartment,
    onSuccess: () => {
      queryClient.invalidateQueries(['departments']);
      setIsDialogOpen(false);
      setEditingDepartment(null);
      reset();
      toast.success('✅ Department updated successfully!', {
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
    mutationFn: deleteDepartment,
    onSuccess: () => {
      queryClient.invalidateQueries(['departments']);
      setDeleteDialogOpen(false);
      setDepartmentToDelete(null);
      toast.success('🗑️ Department deleted successfully!', {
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
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(departmentSchema),
  });

  const watchedName = watch('name');

  const onSubmit = data => {
    if (editingDepartment) {
      updateMutation.mutate({ id: editingDepartment.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = department => {
    setEditingDepartment(department);
    reset({ name: department.name });
    setIsDialogOpen(true);
  };

  const handleDelete = department => {
    setDepartmentToDelete(department);
    setDeleteDialogOpen(true);
  };

  const handleView = department => {
    setViewingDepartment(department);
    setViewDialogOpen(true);
  };

  const handleAdd = () => {
    setEditingDepartment(null);
    reset({ name: '' });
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
    if (departmentToDelete) {
      deleteMutation.mutate(departmentToDelete.id);
    }
  };

  const columns = [
    {
      header: 'Department Name',
      key: 'name',
      render: department => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center">
            <Building2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="font-semibold text-gray-900">{department.name}</div>
            <div className="text-sm text-gray-500">Department</div>
          </div>
        </div>
      ),
    },
    {
      header: 'Students',
      key: 'students',
      render: department => (
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-gray-500" />
          <span className="font-medium text-gray-900">{department._count?.students || 0}</span>
          <span className="text-sm text-gray-500">students</span>
        </div>
      ),
    },
    {
      header: 'Created Date',
      key: 'createdAt',
      render: department => (
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-gray-500" />
          <div>
            <div className="text-sm font-medium text-gray-900">
              {new Date(department.createdAt).toLocaleDateString()}
            </div>
            <div className="text-xs text-gray-500">
              {new Date(department.createdAt).toLocaleTimeString()}
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'Status',
      key: 'status',
      render: department => (
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
          <span className="text-sm font-medium text-green-700 bg-green-50 px-2 py-1 rounded-full">
            Active
          </span>
        </div>
      ),
    },
  ];

  return (
    <ProtectedPage>
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
        <div className="container mx-auto px-4 py-8">
          <DataTable
            title="Departments"
            description="Organize and manage your company departments"
            data={departmentsData?.departments || []}
            columns={columns}
            onEdit={handleEdit}
            onDelete={session?.user?.role === 'admin' ? handleDelete : undefined}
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
            pagination={departmentsData?.pagination}
            onPageChange={page => setPaginationState(prev => ({ ...prev, page }))}
            onPageSizeChange={pageSize => setPaginationState({ page: 1, pageSize })}
            emptyMessage="No departments found. Create your first department to get started!"
            className="shadow-xl"
          />

          <FormDialog
            open={isDialogOpen}
            onOpenChange={setIsDialogOpen}
            title={editingDepartment ? 'Edit Department' : 'Create New Department'}
            description={
              editingDepartment
                ? 'Update the department information below'
                : 'Add a new department to your organization'
            }
            onSubmit={handleSubmit(onSubmit)}
            onCancel={() => {
              setIsDialogOpen(false);
              setEditingDepartment(null);
              reset();
            }}
            submitLabel={editingDepartment ? 'Update Department' : 'Create Department'}
            isLoading={createMutation.isLoading || updateMutation.isLoading}
            isEdit={!!editingDepartment}
            size="default"
          >
            <FormSection
              title="Department Information"
              description="Enter the basic information for the department"
            >
              <FormField
                label="Department Name"
                name="name"
                type="text"
                placeholder="Enter department name (e.g., Human Resources, Finance)"
                register={register}
                error={errors.name}
                required={true}
                value={watchedName}
                icon={Building2}
                description="Choose a clear, descriptive name for the department"
              />
            </FormSection>

            {editingDepartment && (
              <FormSection
                title="Department Statistics"
                description="Current department information"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                    <div className="flex items-center gap-2 mb-2">
                      <Users className="h-5 w-5 text-blue-600" />
                      <span className="font-medium text-blue-900">Students</span>
                    </div>
                    <div className="text-2xl font-bold text-blue-700">
                      {editingDepartment.students?.length || 0}
                    </div>
                  </div>
                  <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                    <div className="flex items-center gap-2 mb-2">
                      <Calendar className="h-5 w-5 text-green-600" />
                      <span className="font-medium text-green-900">Created</span>
                    </div>
                    <div className="text-sm font-medium text-green-700">
                      {new Date(editingDepartment.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              </FormSection>
            )}
          </FormDialog>

          <ConfirmDialog
            open={deleteDialogOpen}
            onOpenChange={setDeleteDialogOpen}
            title="Delete Department"
            description={
              departmentToDelete
                ? `Are you sure you want to delete &quot;${departmentToDelete.name}&quot;? This action cannot be undone and will affect all associated students.`
                : 'Are you sure you want to delete this department?'
            }
            onConfirm={confirmDelete}
            onCancel={() => {
              setDeleteDialogOpen(false);
              setDepartmentToDelete(null);
            }}
            confirmLabel="Delete Department"
            cancelLabel="Cancel"
            isLoading={deleteMutation.isLoading}
            variant="destructive"
            icon={Trash2}
          />

          {/* View Department Dialog */}
          <FormDialog
            open={viewDialogOpen}
            onOpenChange={setViewDialogOpen}
            title={`Department Details - ${viewingDepartment?.name}`}
            description="View department information and details"
            onSubmit={() => setViewDialogOpen(false)}
            isLoading={false}
            isEdit={false}
            isView={true}
            size="lg"
          >
            {viewingDepartment && (
              <div className="space-y-6">
                {/* Section 1: Basic Information */}
                <FormSection
                  title="🏢 Basic Information"
                  description="Department details and identification"
                >
                  <div className="space-y-6">
                    {/* Department Details */}
                    <div className="grid grid-cols-1 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Department Name</label>
                        <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                          <Building2 className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-900 font-semibold">{viewingDepartment.name}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </FormSection>

                {/* Section 2: Statistics */}
                <FormSection
                  title="📊 Department Statistics"
                  description="Student count and department metrics"
                >
                  <div className="space-y-6">
                    {/* Student Count */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Total Students</label>
                        <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                          <Users className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-900 font-semibold">
                            {viewingDepartment.students?.length || 0} students
                          </span>
                        </div>
                      </div>

                      <div>
                        <label className="text-sm font-medium text-gray-700">Status</label>
                        <div className="mt-1 p-3 bg-gray-50 rounded-md">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                            <span className="text-sm font-medium text-green-700 bg-green-50 px-2 py-1 rounded-full">
                              Active
                            </span>
                          </div>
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
                          <span className="text-gray-900">
                            {new Date(viewingDepartment.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label className="text-sm font-medium text-gray-700">Last Updated</label>
                        <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                          <Calendar className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-900">
                            {new Date(viewingDepartment.updatedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </FormSection>

                {/* Section 4: Student List */}
                {viewingDepartment.students && viewingDepartment.students.length > 0 && (
                  <FormSection
                    title="👥 Department Students"
                    description="List of students in this department"
                  >
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Student List</label>
                        <div className="mt-2 space-y-2">
                          {viewingDepartment.students.map((student, index) => (
                            <div
                              key={student.id || index}
                              className="flex items-center justify-between p-3 bg-gray-50 rounded-md"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                                  <span className="text-sm font-medium text-blue-600">
                                    {student.name?.charAt(0)?.toUpperCase() || 'U'}
                                  </span>
                                </div>
                                <div>
                                  <div className="text-sm font-medium text-gray-900">{student.name}</div>
                                  <div className="text-xs text-gray-500">{student.post || 'No position'}</div>
                                </div>
                              </div>
                            </div>
                          ))}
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
