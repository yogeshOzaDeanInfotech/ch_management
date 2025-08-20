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
import { OtherDocumentUpload } from '../components/forms/other-document-upload';
import { AvatarUpload } from '../components/forms/avatar-upload';
import { DocumentUpload } from '../components/forms/document-upload';
import { Avatar, AvatarFallback, AvatarImage } from '../components/ui/avatar';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../components/ui/tooltip';
import {
  User,
  Mail,
  Phone,
  Calendar,
  Building2,
  MapPin,
  GraduationCap,
  Briefcase,
  CreditCard,
  Users,
  Trash2,
  RefreshCw,
  Badge as BadgeIcon,
  UserCheck,
  Upload,
  AlertCircle,
  IndianRupee,
  Download,
  FileText,
} from 'lucide-react';
import { formatDate, formatCurrency } from '../lib/utils';
import { useSession } from 'next-auth/react';

const studentSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  mobile: z.string().optional(),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  doj: z.string().optional(),
  skills: z.string().optional(),
  aadhar: z.string().optional(),
  pan: z.string().optional(),
  offerCtc: z.string().optional(),
  qualification: z.string().optional(),
  post: z.string().optional(),
  address: z.string().optional(),
  contact: z.string().optional(),
  guardianName: z.string().optional(),
  postalCode: z.string().optional(),
  references: z.string().optional(),
  departmentId: z.string().min(1, 'Department is required'),
  avatarUrl: z.string().optional(),
  aadharFileUrl: z.string().optional(),
  panFileUrl: z.string().optional(),
  otherFiles: z
    .array(
      z.object({
        url: z.string(),
        description: z.string(),
      })
    )
    .optional(),
});

const fetchStudents = async (params = {}) => {
  const queryParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      queryParams.append(key, value);
    }
  });
  const response = await fetch(`/api/students?${queryParams}`);
  if (!response.ok) throw new Error('Failed to fetch students');
  return response.json();
};

const fetchDepartments = async () => {
  const response = await fetch('/api/departments?page=1&pageSize=1000');
  if (!response.ok) throw new Error('Failed to fetch departments');
  const data = await response.json();
  return Array.isArray(data) ? data : data.departments;
};

const createStudent = async data => {
  console.log('worked');
  const response = await fetch('/api/students', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to create student');
  }
  return response.json();
};

const updateStudent = async ({ id, data }) => {
  const response = await fetch(`/api/students/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to update student');
  }
  return response.json();
};

const deleteStudent = async id => {
  const response = await fetch(`/api/students/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to delete student');
  }
  return response.json();
};

const uploadFile = async file => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch('/api/upload', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error('File upload failed');
  }

  const data = await response.json();
  return data.urls[0];
};

export default function Students() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [viewingStudent, setViewingStudent] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [otherFiles, setOtherFiles] = useState([]);

  const queryClient = useQueryClient();
  const { data: session } = useSession();

  const [filters, setFilters] = useState({ search: '' });
  const [paginationState, setPaginationState] = useState({ page: 1, pageSize: 10 });

  const { data: studentsData, isLoading, refetch } = useQuery({
    queryKey: ['students', filters, paginationState],
    queryFn: () => fetchStudents({ ...filters, ...paginationState }),
    placeholderData: prev => prev,
  });

  const { data: departments } = useQuery({
    queryKey: ['departments'],
    queryFn: fetchDepartments,
  });

  const createMutation = useMutation({
    mutationFn: createStudent,
    onSuccess: () => {
      queryClient.invalidateQueries(['students']);
      setIsDialogOpen(false);
      reset();
      toast.success('👤 Student created successfully!', {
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
    mutationFn: updateStudent,
    onSuccess: () => {
      queryClient.invalidateQueries(['students']);
      setIsDialogOpen(false);
      setEditingStudent(null);
      reset();
      toast.success('✅ Student updated successfully!', {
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
    mutationFn: deleteStudent,
    onSuccess: () => {
      queryClient.invalidateQueries(['students']);
      setDeleteDialogOpen(false);
      setStudentToDelete(null);
      toast.success('🗑️ Student deleted successfully!', {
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
    resolver: zodResolver(studentSchema),
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    control,
    formState: { errors },
  } = formMethods;

  const watchedDepartmentId = watch('departmentId');
  const watchedName = watch('name');
  const watchedEmail = watch('email');

  const handleFileUpload = async (file, type) => {
    try {
      setUploading(true);
      const url = await uploadFile(file);
      setValue(type, url);
      toast.success('File uploaded successfully!');
    } catch (error) {
      toast.error('Failed to upload file');
      console.error('Upload error:', error);
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async data => {
    const cleanData = {
      ...Object.fromEntries(
        Object.entries(data)
          .map(([key, value]) => {
            if (key === 'offerCtc') {
              return [key, value === '' ? null : parseFloat(value)];
            }
            // For unique fields (email, aadhar, pan), exclude them if they're empty
            if (['email', 'aadhar', 'pan'].includes(key)) {
              return [key, value === '' ? undefined : value];
            }
            return [key, value === '' ? null : value];
          })
          .filter(([key, value]) => {
            // Remove undefined values (which will be excluded from the request)
            return value !== undefined;
          })
      ),
      otherFiles: otherFiles,
    };

    if (editingStudent) {
      updateMutation.mutate({ id: editingStudent.id, data: cleanData });
    } else {
      createMutation.mutate(cleanData);
    }
  };

  const handleEdit = student => {
    setEditingStudent(student);
    const formData = {
      name: student.name || '',
      mobile: student.mobile || '',
      email: student.email || '',
      doj: student.doj ? new Date(student.doj).toISOString().split('T')[0] : '',
      skills: student.skills || '',
      aadhar: student.aadhar || '',
      pan: student.pan || '',
      offerCtc: student.offerCtc ? student.offerCtc.toString() : '',
      qualification: student.qualification || '',
      post: student.post || '',
      address: student.address || '',
      contact: student.contact || '',
      guardianName: student.guardianName || '',
      postalCode: student.postalCode || '',
      references: student.references || '',
      departmentId: student.departmentId || '',
    };
    reset(formData);
    setValue('avatarUrl', student.avatarUrl || '');
    setValue('aadharFileUrl', student.aadharFileUrl || '');
    setValue('panFileUrl', student.panFileUrl || '');

    // Handle both old and new formats of otherFiles
    const otherFilesData = student.otherFiles || [];
    const formattedOtherFiles = otherFilesData.map((file, index) => {
      if (typeof file === 'string') {
        // Old format - just URL string
        return {
          id: `legacy-${index}`,
          url: file,
          fileName: file.split('/').pop() || `Document ${index + 1}`,
          fileType: file.split('.').pop()?.toLowerCase() || 'unknown',
          fileExtension: file.split('.').pop()?.toLowerCase() || 'unknown',
          description: `Document ${index + 1}`,
          uploadedAt: new Date().toISOString(),
        };
      } else if (file.url && !file.id) {
        // Partial new format - has url and description but no id
        return {
          id: `migrated-${index}`,
          url: file.url,
          fileName: file.url.split('/').pop() || file.fileName || `Document ${index + 1}`,
          fileType: file.fileType || file.url.split('.').pop()?.toLowerCase() || 'unknown',
          fileExtension:
            file.fileExtension || file.url.split('.').pop()?.toLowerCase() || 'unknown',
          description: file.description || `Document ${index + 1}`,
          uploadedAt: file.uploadedAt || new Date().toISOString(),
        };
      } else {
        // New format - complete object
        return file;
      }
    });

    setOtherFiles(formattedOtherFiles);
    setIsDialogOpen(true);
  };

  const handleDelete = student => {
    setStudentToDelete(student);
    setDeleteDialogOpen(true);
  };

  const handleView = student => {
    setViewingStudent(student);
    setViewDialogOpen(true);
  };

  const handleAdd = () => {
    setEditingStudent(null);
    reset({
      name: '',
      mobile: '',
      email: '',
      doj: '',
      skills: '',
      aadhar: '',
      pan: '',
      offerCtc: '',
      qualification: '',
      post: '',
      address: '',
      contact: '',
      guardianName: '',
      postalCode: '',
      references: '',
      departmentId: '',
    });
    setValue('avatarUrl', '');
    setValue('aadharFileUrl', '');
    setValue('panFileUrl', '');
    setOtherFiles([]);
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
    if (studentToDelete) {
      deleteMutation.mutate(studentToDelete.id);
    }
  };

  const columns = [
    {
      header: 'ID',
      key: 'studentId',
      render: student => (
        <span className="font-mono text-sm text-gray-900">{student.studentId}</span>
      ),
    },
    {
      header: 'Student',
      key: 'name',
      render: student => (
        <div className="flex items-center gap-3">
          <Avatar className="w-12 h-12 border-2 border-gray-200">
            {student.avatarUrl ? (
              <AvatarImage src={student.avatarUrl} alt={student.name} className="object-cover" />
            ) : (
              <AvatarFallback className="bg-gradient-to-br from-purple-500 to-pink-600 text-white font-semibold">
                {student.name
                  ?.split(' ')
                  .map(n => n[0])
                  .join('')
                  .toUpperCase() || 'U'}
              </AvatarFallback>
            )}
          </Avatar>
          <div>
            <div className="font-semibold text-gray-900">{student.name}</div>
            <div className="text-sm text-gray-500 flex items-center gap-1">
              <Mail className="h-3 w-3" />
              {student.email || 'No email'}
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'Department',
      key: 'department',
      render: student => (
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-gray-500" />
          <span className="font-medium text-gray-900">
            {student.department?.name || 'No Department'}
          </span>
        </div>
      ),
    },
    {
      header: 'Contact',
      key: 'mobile',
      render: student => (
        <div className="space-y-1">
          {student.mobile && (
            <div className="flex items-center gap-2 text-sm">
              <Phone className="h-3 w-3 text-gray-500" />
              <span>{student.mobile}</span>
            </div>
          )}
          {student.email && (
            <div className="flex items-center gap-2 text-sm">
              <Mail className="h-3 w-3 text-gray-500" />
              <span className="text-blue-600">{student.email}</span>
            </div>
          )}
        </div>
      ),
    },
    {
      header: 'Position',
      key: 'post',
      render: student => (
        <div className="space-y-1">
          {student.post && (
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-gray-500" />
              <span className="font-medium text-gray-900">{student.post}</span>
            </div>
          )}
          {student.qualification && (
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <GraduationCap className="h-3 w-3" />
              <span>{student.qualification}</span>
            </div>
          )}
        </div>
      ),
    },
    {
      header: 'CTC',
      key: 'offerCtc',
      render: student => (
        <div className="flex items-center gap-2">
          <IndianRupee className="h-4 w-4 text-gray-500" />
          <div>
            <div className="font-medium text-gray-900">
              {student.offerCtc ? formatCurrency(student.offerCtc) : 'Not specified'}
            </div>
            {student.offerCtc && <div className="text-xs text-gray-500">Annual</div>}
          </div>
        </div>
      ),
    },
    {
      header: 'Join Date',
      key: 'doj',
      render: student => (
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-gray-500" />
          <div>
            <div className="text-sm font-medium text-gray-900">
              {student.doj ? formatDate(student.doj) : 'Not specified'}
            </div>
            {student.doj && (
              <div className="text-xs text-gray-500">
                {Math.floor((new Date() - new Date(student.doj)) / (1000 * 60 * 60 * 24))} days ago
              </div>
            )}
          </div>
        </div>
      ),
    },
    {
      header: 'Status',
      key: 'status',
      render: student => (
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
          <span className="text-sm font-medium text-green-700 bg-green-50 px-2 py-1 rounded-full">
            Active
          </span>
        </div>
      ),
    },
  ];

  const departmentOptions =
    departments?.map(dept => ({
      value: dept.id,
      label: dept.name,
    })) || [];

  if (isLoading) {
    return (
      <Layout>
        <div className="container mx-auto py-8 space-y-8">
          <div className="space-y-2">
            <div className="h-8 w-48 bg-muted animate-pulse rounded-md" />
            <div className="h-4 w-96 bg-muted animate-pulse rounded-md" />
          </div>
          <div className="space-y-4">
            <div className="h-10 w-full bg-muted animate-pulse rounded-md" />
            {[1, 2, 3].map(i => (
              <div key={i} className="h-16 w-full bg-muted animate-pulse rounded-md" />
            ))}
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto py-2 space-y-2">
        <DataTable
          title="Students"
          description="Manage your students and their details"
          data={studentsData?.students || []}
          columns={columns}
          onEdit={handleEdit}
          onDelete={session?.user?.role === 'admin' ? handleDelete : undefined}
          onAdd={handleAdd}
          onView={handleView}
          onRowClick={handleView}
          onRefresh={handleRefresh}
          loading={isLoading}
          searchable={true}
          onSearchChange={value => {
            setFilters(prev => ({ ...prev, search: value }));
            setPaginationState(prev => ({ ...prev, page: 1 }));
          }}
          sortable={true}
          paginated={true}
          pagination={studentsData?.pagination}
          onPageChange={page => setPaginationState(prev => ({ ...prev, page }))}
          onPageSizeChange={pageSize => setPaginationState({ page: 1, pageSize })}
          emptyMessage="No students found. Add your first student to get started!"
          className="shadow-xl"
        />

        <FormDialog
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          title={editingStudent ? 'Edit Student' : 'Add New Student'}
          description={
            editingStudent
              ? 'Update student information in your organization.'
              : 'Add a new student to your organization.'
          }
          onSubmit={handleSubmit(onSubmit)}
          isLoading={createMutation.isLoading || updateMutation.isLoading}
          isEdit={!!editingStudent}
          size="lg"
          formMethods={formMethods}
        >
          {/* Section 1: Profile & Basic Information */}
          <FormSection
            title="👤 Profile & Basic Information"
            description="Student's personal details and contact information"
          >
            <div className="space-y-6">
              {/* Profile Picture */}
              <AvatarUpload
                value={watch('avatarUrl')}
                onChange={url => setValue('avatarUrl', url)}
                label="Profile Picture"
                description="Upload student's profile picture"
                loading={uploading}
              />

              {/* Basic Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Full Name"
                  name="name"
                  description="Student's full name"
                  register={register}
                  control={control}
                  error={errors.name}
                  required={true}
                />

                <FormField
                  label="Email Address"
                  name="email"
                  description="Work email address"
                  register={register}
                  control={control}
                  error={errors.email}
                />
              </div>

              {/* Contact Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Mobile Number"
                  name="mobile"
                  description="Primary contact number"
                  register={register}
                  control={control}
                  error={errors.mobile}
                />

                <FormField
                  label="Alternative Contact"
                  name="contact"
                  description="Secondary contact number"
                  register={register}
                  control={control}
                  error={errors.contact}
                />
              </div>

              {/* Guardian Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Guardian Name"
                  name="guardianName"
                  description="Name of guardian or emergency contact"
                  register={register}
                  control={control}
                  error={errors.guardianName}
                />
              </div>
            </div>
          </FormSection>

          {/* Section 2: Employment Details */}
          <FormSection
            title="💼 Employment Details"
            description="Job position, department, and compensation information"
          >
            <div className="space-y-6">
              {/* Job Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Department"
                  name="departmentId"
                  description="Select student's department"
                  type="select"
                  register={register}
                  control={control}
                  error={errors.departmentId}
                  options={departmentOptions}
                  required={true}
                />

                <FormField
                  label="Position/Designation"
                  name="post"
                  description="Current job position or designation"
                  register={register}
                  control={control}
                  error={errors.post}
                />
              </div>

              {/* Joining & Qualification */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Date of Joining"
                  name="doj"
                  description="When the student started working"
                  type="date"
                  register={register}
                  control={control}
                  error={errors.doj}
                />

                <FormField
                  label="Qualification"
                  name="qualification"
                  description="Highest educational qualification"
                  register={register}
                  control={control}
                  error={errors.qualification}
                />
              </div>

              {/* Compensation */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Cost to Company (CTC)"
                  name="offerCtc"
                  description="Annual cost to company in Indian Rupees"
                  type="currency"
                  control={control}
                  error={errors.offerCtc}
                  placeholder="Enter amount"
                  icon={IndianRupee}
                />
              </div>

              {/* Skills */}
              <div className="grid grid-cols-1 gap-4">
                <FormField
                  label="Skills & Expertise"
                  name="skills"
                  description="List student's skills, certifications, and areas of expertise"
                  type="textarea"
                  register={register}
                  control={control}
                  error={errors.skills}
                  placeholder="e.g., JavaScript, React, Project Management, etc."
                />
              </div>
            </div>
          </FormSection>

          {/* Section 3: Address & Location */}
          <FormSection
            title="📍 Address & Location"
            description="Residential address and location details"
          >
            <div className="space-y-6">
              {/* Address */}
              <div className="grid grid-cols-1 gap-4">
                <FormField
                  label="Complete Address"
                  name="address"
                  description="Full residential address"
                  type="textarea"
                  register={register}
                  control={control}
                  error={errors.address}
                  placeholder="Enter complete residential address"
                />
              </div>

              {/* Postal & References */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Postal Code"
                  name="postalCode"
                  description="ZIP or postal code"
                  register={register}
                  control={control}
                  error={errors.postalCode}
                />

                <FormField
                  label="References"
                  name="references"
                  description="Professional or personal references"
                  register={register}
                  control={control}
                  error={errors.references}
                />
              </div>
            </div>
          </FormSection>

          {/* Section 4: Identity Documents */}
          <FormSection
            title="🆔 Identity Documents"
            description="Government ID proofs and official documents"
          >
            <div className="space-y-6">
              {/* ID Numbers */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Aadhaar Number"
                  name="aadhar"
                  description="12-digit Aadhaar card number"
                  register={register}
                  control={control}
                  error={errors.aadhar}
                  placeholder="XXXX XXXX XXXX"
                />

                <FormField
                  label="PAN Number"
                  name="pan"
                  description="10-character PAN card number"
                  register={register}
                  control={control}
                  error={errors.pan}
                  placeholder="ABCDE1234F"
                />
              </div>

              {/* Document Uploads */}
              <div className="space-y-4">
                <DocumentUpload
                  value={watch('aadharFileUrl')}
                  onChange={url => setValue('aadharFileUrl', url)}
                  label="Aadhaar Card Document"
                  description="Upload Aadhaar card (PDF, JPG, PNG) - Max 5MB"
                  accept=".pdf,.jpg,.jpeg,.png"
                  maxSize={5}
                  loading={uploading}
                />

                <DocumentUpload
                  value={watch('panFileUrl')}
                  onChange={url => setValue('panFileUrl', url)}
                  label="PAN Card Document"
                  description="Upload PAN card (PDF, JPG, PNG) - Max 5MB"
                  accept=".pdf,.jpg,.jpeg,.png"
                  maxSize={5}
                  loading={uploading}
                />

                <OtherDocumentUpload
                  value={otherFiles}
                  onChange={setOtherFiles}
                  label="Other Documents"
                  description="Upload additional documents (certificates, experience letters, etc.) - Max 5MB each"
                  maxSize={5}
                />

                {/* Legacy file display - keeping for backward compatibility */}
                {otherFiles
                  .filter(file => typeof file === 'string' || !file.id)
                  .map((file, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-2 p-2 rounded-md border bg-white"
                    >
                      <input
                        type="text"
                        placeholder="Document description"
                        className="flex-1 bg-transparent border-none focus:outline-none text-sm"
                        value={file.description || ''}
                        onChange={e => {
                          const newFiles = [...otherFiles];
                          if (typeof newFiles[index] === 'string') {
                            newFiles[index] = {
                              url: newFiles[index],
                              description: e.target.value,
                            };
                          } else {
                            newFiles[index].description = e.target.value;
                          }
                          setOtherFiles(newFiles);
                        }}
                      />
                      <button
                        type="button"
                        className="text-destructive hover:text-destructive/80"
                        onClick={() => {
                          setOtherFiles(files => files.filter((_, i) => i !== index));
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </FormSection>
        </FormDialog>

        <ConfirmDialog
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          title="Delete Student"
          description={
            studentToDelete
              ? `Are you sure you want to delete "${studentToDelete.name}"? This action cannot be undone.`
              : 'Are you sure you want to delete this student?'
          }
          onConfirm={confirmDelete}
          loading={deleteMutation.isLoading}
          actionLabel="Delete Student"
          actionVariant="destructive"
        />

        {/* View Student Dialog */}
        <FormDialog
          open={viewDialogOpen}
          onOpenChange={setViewDialogOpen}
          title={`Student Details - ${viewingStudent?.name}`}
          description="View student information and details"
          onSubmit={() => setViewDialogOpen(false)}
          isLoading={false}
          isEdit={false}
          isView={true}
          size="lg"
        >
          {viewingStudent && (
            <div className="space-y-6">
              {/* Section 1: Profile & Basic Information */}
              <FormSection
                title="👤 Profile & Basic Information"
                description="Student's personal details and contact information"
              >
                <div className="space-y-6">
                  {/* Profile Picture */}
                  <div>
                    <label className="text-sm font-medium text-gray-700">Profile Picture</label>
                    <div className="mt-1 flex items-center gap-3">
                      <Avatar className="h-16 w-16">
                        <AvatarImage src={viewingStudent.avatarUrl} />
                        <AvatarFallback>
                          {viewingStudent.name?.charAt(0)?.toUpperCase() || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="text-sm text-gray-500">
                        {viewingStudent.avatarUrl ? 'Profile picture uploaded' : 'No profile picture'}
                      </div>
                    </div>
                  </div>

                  {/* Basic Details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Full Name</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingStudent.name}</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Email Address</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingStudent.email || 'Not specified'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Contact Information */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Mobile Number</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingStudent.mobile || 'Not specified'}</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Alternative Contact</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingStudent.contact || 'Not specified'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Guardian Information */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Guardian Name</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingStudent.guardianName || 'Not specified'}</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Address</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingStudent.address || 'Not specified'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Additional Details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Postal Code</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingStudent.postalCode || 'Not specified'}</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">References</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingStudent.references || 'Not specified'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </FormSection>

              {/* Section 2: Professional Information */}
              <FormSection
                title="💼 Professional Information"
                description="Student's work-related details and qualifications"
              >
                <div className="space-y-6">
                  {/* Work Details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Department</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">
                          {departments?.find(dept => dept.id === viewingStudent.departmentId)?.name || 'Not assigned'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Position</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingStudent.post || 'Not specified'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Employment Details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Date of Joining</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">
                          {viewingStudent.doj ? formatDate(viewingStudent.doj) : 'Not specified'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Offer CTC</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">
                          {viewingStudent.offerCtc ? formatCurrency(viewingStudent.offerCtc) : 'Not specified'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Skills and Qualifications */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Skills</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingStudent.skills || 'Not specified'}</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Qualification</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingStudent.qualification || 'Not specified'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </FormSection>

              {/* Section 3: Documents */}
              <FormSection
                title="📄 Documents"
                description="Student's uploaded documents and certificates"
              >
                <div className="space-y-6">
                  {/* Aadhaar and PAN */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Aadhaar Number</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingStudent.aadhar || 'Not specified'}</span>
                      </div>
                      {viewingStudent.aadharFileUrl && (
                        <div className="mt-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(viewingStudent.aadharFileUrl, '_blank')}
                          >
                            <Download className="h-4 w-4 mr-1" />
                            View Aadhaar Document
                          </Button>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">PAN Number</label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-md">
                        <span className="text-gray-900">{viewingStudent.pan || 'Not specified'}</span>
                      </div>
                      {viewingStudent.panFileUrl && (
                        <div className="mt-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(viewingStudent.panFileUrl, '_blank')}
                          >
                            <Download className="h-4 w-4 mr-1" />
                            View PAN Document
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Other Documents */}
                  {viewingStudent.otherFiles && viewingStudent.otherFiles.length > 0 && (
                    <div>
                      <label className="text-sm font-medium text-gray-700">Other Documents</label>
                      <div className="mt-2 space-y-2">
                        {viewingStudent.otherFiles.map((file, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between p-3 bg-gray-50 rounded-md"
                          >
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 text-gray-500" />
                              <span className="text-sm text-gray-700">
                                {typeof file === 'string' ? file.split('/').pop() : file.fileName || file.url?.split('/').pop()}
                              </span>
                              {typeof file !== 'string' && file.description && (
                                <span className="text-xs text-gray-500">({file.description})</span>
                              )}
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => window.open(typeof file === 'string' ? file : file.url, '_blank')}
                            >
                              <Download className="h-4 w-4 mr-1" />
                              Download
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </FormSection>
            </div>
          )}
        </FormDialog>
      </div>
    </Layout>
  );
}
