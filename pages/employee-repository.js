import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'react-toastify';
import Layout from '../components/layout/Layout';
import DataTable from '../components/common/DataTable';
import { FormDialog, ConfirmDialog } from '../components/forms/enhanced-dialog';
import { FormField, FormSection } from '../components/forms/form-field';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../components/ui/tooltip';
import {
  User,
  Calendar,
  Mail,
  Phone,
  Building,
  Briefcase,
  GraduationCap,
  DollarSign,
  Hash,
  CheckCircle,
  XCircle,
  Eye,
  Edit,
  Trash2,
  RefreshCw,
  Plus,
  Search,
  Filter,
} from 'lucide-react';
import { formatDate } from '../lib/utils';
import { useSession } from 'next-auth/react';
import * as XLSX from 'xlsx';

const employeeSchema = z.object({
  applicantName: z.string().min(1, 'Applicant name is required'),
  contactNumber: z.string().min(1, 'Contact number is required'),
  emailId: z.string().email('Valid email is required'),
  companyName: z.string().min(1, 'Company name is required'),
  skillset: z.string().min(1, 'Skillset is required'),
  designation: z.string().min(1, 'Designation is required'),
  dateOfJoining: z.string().min(1, 'Date of joining is required'),
  dateOfRelieving: z.string().optional(),
  remunerations: z.string().min(1, 'Remunerations are required'),
  reportedTo: z.string().min(1, 'Supervisor is required'),
  reasonForLeaving: z.string().min(50, 'Reason must be at least 50 characters').max(60, 'Reason must not exceed 60 characters'),
  exitFormalitiesStatus: z.boolean().default(false),
});

const fetchEmployees = async (params = {}) => {
  const queryParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      queryParams.append(key, value);
    }
  });

  const response = await fetch(`/api/employee-repository?${queryParams}`);
  if (!response.ok) throw new Error('Failed to fetch employees');
  return response.json();
};

const createEmployee = async data => {
  const response = await fetch('/api/employee-repository', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to create employee');
  }
  return response.json();
};

const updateEmployee = async ({ id, data }) => {
  const response = await fetch(`/api/employee-repository/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to update employee');
  }
  return response.json();
};

const deleteEmployee = async id => {
  const response = await fetch(`/api/employee-repository/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to delete employee');
  }
  return response.json();
};

export default function EmployeeRepository() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [employeeToDelete, setEmployeeToDelete] = useState(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [viewingEmployee, setViewingEmployee] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 10,
  });

  const queryClient = useQueryClient();
  const { data: session } = useSession();

  const {
    data: employeesData,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['employees', filters, pagination],
    queryFn: () => fetchEmployees({ ...filters, ...pagination }),
    placeholderData: prev => prev,
  });

  const createMutation = useMutation({
    mutationFn: createEmployee,
    onSuccess: () => {
      queryClient.invalidateQueries(['employees']);
      setIsDialogOpen(false);
      reset();
      toast.success('👤 Employee added successfully!', {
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
    mutationFn: updateEmployee,
    onSuccess: () => {
      queryClient.invalidateQueries(['employees']);
      setIsDialogOpen(false);
      setEditingEmployee(null);
      reset();
      toast.success('✅ Employee updated successfully!', {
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
    mutationFn: deleteEmployee,
    onSuccess: () => {
      queryClient.invalidateQueries(['employees']);
      setDeleteDialogOpen(false);
      setEmployeeToDelete(null);
      toast.success('🗑️ Employee deleted successfully!', {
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

  const formMethods = useForm({
    resolver: zodResolver(employeeSchema),
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = formMethods;

  const onSubmit = async data => {
    const cleanData = {
      ...data,
      dateOfJoining: data.dateOfJoining,
      dateOfRelieving: data.dateOfRelieving || null,
      exitFormalitiesStatus: data.exitFormalitiesStatus || false,
    };

    if (editingEmployee) {
      updateMutation.mutate({ id: editingEmployee.id, data: cleanData });
    } else {
      createMutation.mutate(cleanData);
    }
  };

  const handleEdit = employee => {
    setEditingEmployee(employee);
    const formData = {
      applicantName: employee.applicantName || '',
      contactNumber: employee.contactNumber || '',
      emailId: employee.emailId || '',
      companyName: employee.companyName || '',
      skillset: employee.skillset || '',
      designation: employee.designation || '',
      dateOfJoining: employee.dateOfJoining ? new Date(employee.dateOfJoining).toISOString().split('T')[0] : '',
      dateOfRelieving: employee.dateOfRelieving ? new Date(employee.dateOfRelieving).toISOString().split('T')[0] : '',
      remunerations: employee.remunerations || '',
      reportedTo: employee.reportedTo || '',
      reasonForLeaving: employee.reasonForLeaving || '',
      exitFormalitiesStatus: employee.exitFormalitiesStatus || false,
    };
    reset(formData);
    setIsDialogOpen(true);
  };

  const handleAddNew = () => {
    setEditingEmployee(null);
    reset({
      applicantName: '',
      contactNumber: '',
      emailId: '',
      companyName: '',
      skillset: '',
      designation: '',
      dateOfJoining: '',
      dateOfRelieving: '',
      remunerations: '',
      reportedTo: '',
      reasonForLeaving: '',
      exitFormalitiesStatus: false,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = employee => {
    setEmployeeToDelete(employee);
    setDeleteDialogOpen(true);
  };

  const handleView = employee => {
    setViewingEmployee(employee);
    setViewDialogOpen(true);
  };

  const confirmDelete = () => {
    if (employeeToDelete) {
      deleteMutation.mutate(employeeToDelete.id);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, page: 1 })); // Reset to first page
  };

  const handlePageChange = page => {
    setPagination(prev => ({ ...prev, page }));
  };

  const handlePageSizeChange = pageSize => {
    setPagination(prev => ({ page: 1, pageSize }));
  };

  // DataTable columns configuration
  const employeeColumns = [
    {
      key: 'employeeId',
      header: 'Employee ID',
      sortable: true,
      render: item => (
        <div className="flex items-center gap-2">
          <Hash className="h-3 w-3 text-gray-500" />
          <span className="font-mono text-sm font-semibold">{item.employeeId}</span>
        </div>
      ),
    },
    {
      key: 'applicantName',
      header: 'Applicant Name',
      sortable: true,
      render: item => (
        <div className="flex items-center gap-2">
          <User className="h-3 w-3 text-gray-500" />
          <span className="font-medium">{item.applicantName}</span>
        </div>
      ),
    },
    {
      key: 'emailId',
      header: 'Email',
      sortable: true,
      render: item => (
        <div className="flex items-center gap-2">
          <Mail className="h-3 w-3 text-gray-500" />
          <span className="text-sm">{item.emailId}</span>
        </div>
      ),
    },
    {
      key: 'companyName',
      header: 'Company',
      sortable: true,
      render: item => (
        <div className="flex items-center gap-2">
          <Building className="h-3 w-3 text-gray-500" />
          <span>{item.companyName}</span>
        </div>
      ),
    },
    {
      key: 'designation',
      header: 'Designation',
      sortable: true,
      render: item => (
        <div className="flex items-center gap-2">
          <Briefcase className="h-3 w-3 text-gray-500" />
          <span>{item.designation}</span>
        </div>
      ),
    },
    {
      key: 'dateOfJoining',
      header: 'Date of Joining',
      sortable: true,
      render: item => (
        <div className="flex items-center gap-2">
          <Calendar className="h-3 w-3 text-gray-500" />
          <span className="text-sm">{formatDate(item.dateOfJoining)}</span>
        </div>
      ),
    },
    {
      key: 'exitFormalitiesStatus',
      header: 'Exit Status',
      sortable: true,
      render: item => (
        <div className="flex items-center gap-2">
          {item.exitFormalitiesStatus ? (
            <Badge className="bg-green-100 text-green-800 hover:bg-green-200">
              <CheckCircle className="h-3 w-3 mr-1" />
              Completed
            </Badge>
          ) : (
            <Badge className="bg-red-100 text-red-800 hover:bg-red-200">
              <XCircle className="h-3 w-3 mr-1" />
              Pending
            </Badge>
          )}
        </div>
      ),
    },
  ];

  // Export to Excel function
  const handleExportToExcel = () => {
    try {
      // Prepare data for export
      const exportData = (employeesData?.employees || []).map(employee => ({
        'Employee ID': employee.employeeId,
        'Applicant Name': employee.applicantName,
        'Contact Number': employee.contactNumber,
        'Email ID': employee.emailId,
        'Company Name': employee.companyName,
        'Skillset': employee.skillset,
        'Designation': employee.designation,
        'Date of Joining': formatDate(employee.dateOfJoining),
        'Date of Relieving': employee.dateOfRelieving ? formatDate(employee.dateOfRelieving) : 'Not specified',
        'Remunerations': employee.remunerations,
        'Reported To (Supervisor)': employee.reportedTo,
        'Reason for Leaving': employee.reasonForLeaving,
        'Exit Formalities Status': employee.exitFormalitiesStatus ? 'Yes' : 'No',
        'Created At': formatDate(employee.createdAt),
        'Updated At': formatDate(employee.updatedAt),
      }));

      // Create workbook and worksheet
      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.json_to_sheet(exportData);

      // Set column widths
      const columnWidths = [
        { wch: 15 }, // Employee ID
        { wch: 20 }, // Applicant Name
        { wch: 15 }, // Contact Number
        { wch: 25 }, // Email ID
        { wch: 20 }, // Company Name
        { wch: 30 }, // Skillset
        { wch: 20 }, // Designation
        { wch: 15 }, // Date of Joining
        { wch: 15 }, // Date of Relieving
        { wch: 25 }, // Remunerations
        { wch: 25 }, // Reported To
        { wch: 40 }, // Reason for Leaving
        { wch: 20 }, // Exit Formalities Status
        { wch: 20 }, // Created At
        { wch: 20 }, // Updated At
      ];
      worksheet['!cols'] = columnWidths;

      // Add worksheet to workbook
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Employee Repository');

      // Generate filename with current date
      const currentDate = new Date().toISOString().split('T')[0];
      const fileName = `employee_repository_export_${currentDate}.xlsx`;

      // Save the file
      XLSX.writeFile(workbook, fileName);

      toast.success('📊 Employee data exported successfully!', {
        position: 'top-right',
        autoClose: 3000,
      });
    } catch (error) {
      console.error('Export error:', error);
      toast.error('❌ Failed to export employee data', {
        position: 'top-right',
        autoClose: 5000,
      });
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        {/* Data Table */}
        <DataTable
          title="Employee Repository"
          description="Manage employee information and exit formalities."
          data={employeesData?.employees || []}
          columns={employeeColumns}
          loading={isLoading}
          paginated={true}
          searchable={true}
          sortable={true}
          actions={true}
          emptyMessage="No employees found. Add your first employee to get started."
          onRefresh={refetch}
          onAdd={handleAddNew}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onView={handleView}
          onRowClick={handleView}
          onExport={handleExportToExcel}
          pagination={employeesData?.pagination}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          className="shadow-lg"
        />

        {/* Add/Edit Employee Dialog */}
        <FormDialog
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          title={editingEmployee ? 'Edit Employee' : 'Add New Employee'}
          description={
            editingEmployee
              ? 'Update employee information in your repository.'
              : 'Add a new employee to your repository.'
          }
          onSubmit={handleSubmit(onSubmit)}
          isLoading={createMutation.isPending || updateMutation.isPending}
          isEdit={!!editingEmployee}
          size="lg"
          formMethods={formMethods}
        >
          {/* Section 1: Basic Information */}
          <FormSection
            title="👤 Basic Information"
            description="Employee personal and contact details"
          >
            <div className="space-y-6">
              {/* Personal Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Applicant Name"
                  name="applicantName"
                  description="Full name of the employee"
                  register={register}
                  error={errors.applicantName}
                  required={true}
                />

                <FormField
                  label="Contact Number"
                  name="contactNumber"
                  description="Phone number"
                  register={register}
                  error={errors.contactNumber}
                  required={true}
                />
              </div>

              {/* Contact Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Email ID"
                  name="emailId"
                  type="email"
                  description="Email address"
                  register={register}
                  error={errors.emailId}
                  required={true}
                />

                <FormField
                  label="Company Name"
                  name="companyName"
                  description="Current or previous company"
                  register={register}
                  error={errors.companyName}
                  required={true}
                />
              </div>
            </div>
          </FormSection>

          {/* Section 2: Professional Details */}
          <FormSection
            title="💼 Professional Details"
            description="Job role, skills, and employment information"
          >
            <div className="space-y-6">
              {/* Job Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Designation"
                  name="designation"
                  description="Job title or position"
                  register={register}
                  error={errors.designation}
                  required={true}
                />

                <FormField
                  label="Skillset"
                  name="skillset"
                  description="Technical skills and expertise"
                  register={register}
                  error={errors.skillset}
                  required={true}
                />
              </div>

              {/* Employment Dates */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Date of Joining"
                  name="dateOfJoining"
                  type="date"
                  description="Employment start date"
                  register={register}
                  error={errors.dateOfJoining}
                  required={true}
                />

                <FormField
                  label="Date of Relieving"
                  name="dateOfRelieving"
                  type="date"
                  description="Last working day (optional)"
                  register={register}
                  error={errors.dateOfRelieving}
                />
              </div>

              {/* Compensation and Reporting */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Remunerations"
                  name="remunerations"
                  description="Fixed + Variable Cost details"
                  register={register}
                  error={errors.remunerations}
                  required={true}
                />

                <FormField
                  label="Reported To"
                  name="reportedTo"
                  description="Supervisor or manager name"
                  register={register}
                  error={errors.reportedTo}
                  required={true}
                />
              </div>
            </div>
          </FormSection>

          {/* Section 3: Exit Information */}
          <FormSection
            title="🚪 Exit Information"
            description="Reason for leaving and exit formalities"
          >
            <div className="space-y-6">
              {/* Reason for Leaving */}
              <div className="grid grid-cols-1 gap-4">
                <FormField
                  label="Reason for Leaving"
                  name="reasonForLeaving"
                  description="Reason for leaving (50-60 characters)"
                  register={register}
                  error={errors.reasonForLeaving}
                  required={true}
                >
                  <textarea
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter reason for leaving (50-60 characters)..."
                    rows={3}
                    maxLength={60}
                    {...register('reasonForLeaving')}
                  />
                  <div className="text-xs text-gray-500 mt-1">
                    {watch('reasonForLeaving')?.length || 0}/60 characters
                  </div>
                </FormField>
              </div>

              {/* Exit Formalities Status */}
              <div className="grid grid-cols-1 gap-4">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="exitFormalitiesStatus"
                    {...register('exitFormalitiesStatus')}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="exitFormalitiesStatus" className="text-sm font-medium text-gray-700">
                    Exit Formalities Completed
                  </label>
                </div>
                <p className="text-xs text-gray-500">
                  Check this box if all exit formalities have been completed
                </p>
              </div>
            </div>
          </FormSection>
        </FormDialog>

        {/* Delete Confirmation Dialog */}
        <ConfirmDialog
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          title="Delete Employee"
          description={`Are you sure you want to delete employee ${employeeToDelete?.employeeId}? This action cannot be undone.`}
          onConfirm={confirmDelete}
          loading={deleteMutation.isPending}
        />

        {/* View Employee Dialog */}
        <FormDialog
          open={viewDialogOpen}
          onOpenChange={setViewDialogOpen}
          title={`Employee Details - ${viewingEmployee?.employeeId}`}
          description="View employee information and details"
          onSubmit={() => setViewDialogOpen(false)}
          isLoading={false}
          isEdit={false}
          isView={true}
          size="lg"
        >
          {viewingEmployee && (
            <div className="space-y-6">
              {/* Section 1: Basic Information */}
              <FormSection
                title="👤 Basic Information"
                description="Employee personal and contact details"
              >
                <div className="space-y-6">
                  {/* Personal Details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Applicant Name</label>
                      <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                        <User className="h-4 w-4 text-gray-500" />
                        <span className="text-gray-900 font-medium">{viewingEmployee.applicantName}</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Contact Number</label>
                      <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                        <Phone className="h-4 w-4 text-gray-500" />
                        <span className="text-gray-900">{viewingEmployee.contactNumber}</span>
                      </div>
                    </div>
                  </div>

                  {/* Contact Information */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Email ID</label>
                      <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                        <Mail className="h-4 w-4 text-gray-500" />
                        <span className="text-gray-900">{viewingEmployee.emailId}</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Company Name</label>
                      <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                        <Building className="h-4 w-4 text-gray-500" />
                        <span className="text-gray-900">{viewingEmployee.companyName}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </FormSection>

              {/* Section 2: Professional Details */}
              <FormSection
                title="💼 Professional Details"
                description="Job role, skills, and employment information"
              >
                <div className="space-y-6">
                  {/* Job Details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Designation</label>
                      <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                        <Briefcase className="h-4 w-4 text-gray-500" />
                        <span className="text-gray-900">{viewingEmployee.designation}</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Skillset</label>
                      <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                        <GraduationCap className="h-4 w-4 text-gray-500" />
                        <span className="text-gray-900">{viewingEmployee.skillset}</span>
                      </div>
                    </div>
                  </div>

                  {/* Employment Dates */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Date of Joining</label>
                      <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                        <Calendar className="h-4 w-4 text-gray-500" />
                        <span className="text-gray-900">{formatDate(viewingEmployee.dateOfJoining)}</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Date of Relieving</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">
                          {viewingEmployee.dateOfRelieving ? formatDate(viewingEmployee.dateOfRelieving) : 'Not specified'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Compensation and Reporting */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Remunerations</label>
                      <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                        <DollarSign className="h-4 w-4 text-gray-500" />
                        <span className="text-gray-900">{viewingEmployee.remunerations}</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Reported To</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingEmployee.reportedTo}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </FormSection>

              {/* Section 3: Exit Information */}
              <FormSection
                title="🚪 Exit Information"
                description="Reason for leaving and exit formalities"
              >
                <div className="space-y-6">
                  {/* Reason for Leaving */}
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Reason for Leaving</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingEmployee.reasonForLeaving}</span>
                      </div>
                    </div>
                  </div>

                  {/* Exit Formalities Status */}
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Exit Formalities Status</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        {viewingEmployee.exitFormalitiesStatus ? (
                          <Badge className="bg-green-100 text-green-800">
                            <CheckCircle className="h-4 w-4 mr-1" />
                            Completed
                          </Badge>
                        ) : (
                          <Badge className="bg-red-100 text-red-800">
                            <XCircle className="h-4 w-4 mr-1" />
                            Pending
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </FormSection>
            </div>
          )}
        </FormDialog>
      </div>
    </Layout>
  );
}
