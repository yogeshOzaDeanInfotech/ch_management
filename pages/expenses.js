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
import { FileUpload } from '../components/forms/file-upload';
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
  CreditCard,
  Calendar,
  DollarSign,
  Hash,
  FileText,
  Trash2,
  RefreshCw,
  Plus,
  Eye,
  Download,
  Receipt,
  Package,
  Home,
  Cake,
  PartyPopper,
  Zap,
  Wifi,
  Droplets,
  PenTool,
  Search,
  Filter,
} from 'lucide-react';
import { formatDate, formatCurrency } from '../lib/utils';
import { useSession } from 'next-auth/react';
import * as XLSX from 'xlsx';

const expenseSchema = z.object({
  expenseType: z.string().min(1, 'Expense type is required'),
  billCategory: z.string().min(1, 'Bill category is required'),
  date: z.string().min(1, 'Date is required'),
  amount: z
    .string()
    .min(1, 'Amount is required')
    .refine(
      val => !isNaN(parseFloat(val)) && parseFloat(val) > 0,
      'Amount must be a positive number'
    ),
  quantity: z
    .string()
    .min(1, 'Quantity is required')
    .refine(
      val => !isNaN(parseInt(val)) && parseInt(val) > 0,
      'Quantity must be a positive number'
    ),
  gstNo: z.string().optional(),
  gstAmount: z
    .string()
    .optional()
    .refine(val => !val || !isNaN(parseFloat(val)), 'GST amount must be a valid number'),
  remarks: z.string().optional(),
  attachments: z.array(z.string()).optional(),
});

const expenseTypeOptions = [
  { value: 'ELECTRICITY_BILL', label: 'Electricity Bill', icon: Zap },
  { value: 'INTERNET_BILL', label: 'Internet Bill', icon: Wifi },
  { value: 'WATER_BILL', label: 'Water Bill', icon: Droplets },
  { value: 'STATIONARY', label: 'Stationary', icon: PenTool },
  { value: 'HOUSE_KEEPING', label: 'House Keeping', icon: Home },
  { value: 'CAKE_CELEBRATION', label: 'Cake Celebration', icon: Cake },
  { value: 'EVENT_CELEBRATION', label: 'Event Celebration', icon: PartyPopper },
  { value: 'OTHERS', label: 'Others', icon: Package },
];

const getExpenseTypeIcon = type => {
  const option = expenseTypeOptions.find(opt => opt.value === type);
  return option ? option.icon : Package;
};

const getExpenseTypeLabel = type => {
  const option = expenseTypeOptions.find(opt => opt.value === type);
  return option ? option.label : type;
};

const fetchExpenses = async (params = {}) => {
  const queryParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      queryParams.append(key, value);
    }
  });

  const response = await fetch(`/api/expenses?${queryParams}`);
  if (!response.ok) throw new Error('Failed to fetch expenses');
  return response.json();
};

const createExpense = async data => {
  const response = await fetch('/api/expenses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to create expense');
  }
  return response.json();
};

const updateExpense = async ({ id, data }) => {
  const response = await fetch(`/api/expenses/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to update expense');
  }
  return response.json();
};

const deleteExpense = async id => {
  const response = await fetch(`/api/expenses/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to delete expense');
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

export default function Expenses() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [viewingExpense, setViewingExpense] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    expenseType: 'all',
    sortBy: 'date',
    sortOrder: 'desc',
  });
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 10,
  });

  const queryClient = useQueryClient();
  const { data: session } = useSession();

  const {
    data: expensesData,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['expenses', filters, pagination],
    queryFn: () => fetchExpenses({ ...filters, ...pagination }),
  });

  const createMutation = useMutation({
    mutationFn: createExpense,
    onSuccess: () => {
      queryClient.invalidateQueries(['expenses']);
      setIsDialogOpen(false);
      reset();
      setAttachments([]);
      toast.success('💰 Expense created successfully!', {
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
    mutationFn: updateExpense,
    onSuccess: () => {
      queryClient.invalidateQueries(['expenses']);
      setIsDialogOpen(false);
      setEditingExpense(null);
      reset();
      setAttachments([]);
      toast.success('✅ Expense updated successfully!', {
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
    mutationFn: deleteExpense,
    onSuccess: () => {
      queryClient.invalidateQueries(['expenses']);
      setDeleteDialogOpen(false);
      setExpenseToDelete(null);
      toast.success('🗑️ Expense deleted successfully!', {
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
    resolver: zodResolver(expenseSchema),
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = formMethods;

  const handleFileUpload = async file => {
    try {
      setUploading(true);
      const url = await uploadFile(file);
      setAttachments(prev => [...prev, url]);
      toast.success('File uploaded successfully!');
    } catch (error) {
      toast.error('Failed to upload file');
      console.error('Upload error:', error);
    } finally {
      setUploading(false);
    }
  };

  const removeAttachment = index => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const onSubmit = async data => {
    const cleanData = {
      ...data,
      amount: parseFloat(data.amount),
      quantity: parseInt(data.quantity),
      gstAmount: data.gstAmount ? parseFloat(data.gstAmount) : null,
      attachments: attachments.length > 0 ? attachments : null,
    };

    if (editingExpense) {
      updateMutation.mutate({ id: editingExpense.id, data: cleanData });
    } else {
      createMutation.mutate(cleanData);
    }
  };

     const handleEdit = expense => {
     setEditingExpense(expense);
     const formData = {
       expenseType: expense.expenseType || '',
       billCategory: expense.billCategory || '',
       date: expense.date ? new Date(expense.date).toISOString().split('T')[0] : '',
       amount: expense.amount ? expense.amount.toString() : '',
       quantity: expense.quantity ? expense.quantity.toString() : '',
       gstNo: expense.gstNo || '',
       gstAmount: expense.gstAmount ? expense.gstAmount.toString() : '',
       remarks: expense.remarks || '',
     };
     reset(formData);
     setAttachments(expense.attachments || []);
     setIsDialogOpen(true);
   };

   const handleAddNew = () => {
     setEditingExpense(null);
     reset({
       expenseType: '',
       billCategory: '',
       date: '',
       amount: '',
       quantity: '',
       gstNo: '',
       gstAmount: '',
       remarks: '',
     });
     setAttachments([]);
     setIsDialogOpen(true);
   };

     const handleDelete = expense => {
     setExpenseToDelete(expense);
     setDeleteDialogOpen(true);
   };

   const handleView = expense => {
     setViewingExpense(expense);
     setViewDialogOpen(true);
   };

  const confirmDelete = () => {
    if (expenseToDelete) {
      deleteMutation.mutate(expenseToDelete.id);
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
   const expenseColumns = [
     {
       key: 'billNo',
       header: 'Bill No',
       sortable: true,
       render: item => (
         <div className="flex items-center gap-2">
           <Hash className="h-3 w-3 text-gray-500" />
           <span className="font-mono text-sm">{item.billNo}</span>
         </div>
       ),
     },
     {
       key: 'expenseType',
       header: 'Type',
       sortable: true,
       render: item => {
         const Icon = getExpenseTypeIcon(item.expenseType);
         return (
           <div className="flex items-center gap-2">
             <Icon className="h-3 w-3 text-gray-500" />
             <span>{getExpenseTypeLabel(item.expenseType)}</span>
           </div>
         );
       },
     },
    {
      key: 'billCategory',
      header: 'Category',
      sortable: true,
      render: item => (
        <div className="flex items-center gap-2">
          <FileText className="h-3 w-3 text-gray-500" />
          <span>{item.billCategory}</span>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      sortable: true,
      render: item => (
        <div className="flex items-center gap-2">
          <DollarSign className="h-3 w-3 text-gray-500" />
          <span>{formatCurrency(item.amount)}</span>
        </div>
      ),
    },
    {
      key: 'quantity',
      header: 'Quantity',
      sortable: true,
      render: item => (
        <div className="text-center">
          <span>{item.quantity}</span>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      sortable: true,
      render: item => (
        <div className="flex items-center gap-2">
          <Calendar className="h-3 w-3 text-gray-500" />
          <span>{formatDate(item.date)}</span>
        </div>
      ),
    },
         {
       key: 'gstAmount',
       header: 'GST',
       sortable: true,
       render: item => (
         <div className="text-center">
           {item.gstAmount ? (
             <span className="text-sm text-gray-600">{formatCurrency(item.gstAmount)}</span>
           ) : (
             <span className="text-sm text-gray-400">Not specified</span>
           )}
         </div>
       ),
     },
  ];

  // Export to Excel function
  const handleExportToExcel = () => {
    try {
      // Prepare data for export
      const exportData = (expensesData?.expenses || []).map(expense => ({
        'Bill No': expense.billNo,
        'Expense Type': getExpenseTypeLabel(expense.expenseType),
        'Bill Category': expense.billCategory,
        'Date': formatDate(expense.date),
        'Amount (₹)': expense.amount,
        'Quantity': expense.quantity,
        'GST Number': expense.gstNo || 'Not specified',
        'GST Amount (₹)': expense.gstAmount || 'Not specified',
        'Remarks': expense.remarks || 'Not specified',
        'Attachments': expense.attachments?.length > 0 ? `${expense.attachments.length} file(s)` : 'No attachments',
        'Created At': formatDate(expense.createdAt),
        'Updated At': formatDate(expense.updatedAt),
      }));

      // Create workbook and worksheet
      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.json_to_sheet(exportData);

      // Set column widths
      const columnWidths = [
        { wch: 15 }, // Bill No
        { wch: 20 }, // Expense Type
        { wch: 20 }, // Bill Category
        { wch: 12 }, // Date
        { wch: 15 }, // Amount
        { wch: 10 }, // Quantity
        { wch: 20 }, // GST Number
        { wch: 15 }, // GST Amount
        { wch: 30 }, // Remarks
        { wch: 15 }, // Attachments
        { wch: 20 }, // Created At
        { wch: 20 }, // Updated At
      ];
      worksheet['!cols'] = columnWidths;

      // Add worksheet to workbook
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Expenses');

      // Generate filename with current date
      const currentDate = new Date().toISOString().split('T')[0];
      const fileName = `expenses_export_${currentDate}.xlsx`;

      // Save the file
      XLSX.writeFile(workbook, fileName);

      toast.success('📊 Expense data exported successfully!', {
        position: 'top-right',
        autoClose: 3000,
      });
    } catch (error) {
      console.error('Export error:', error);
      toast.error('❌ Failed to export expense data', {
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
           title="Expenses"
           description="Manage your expenses and their details."
           data={expensesData?.expenses || []}
           columns={expenseColumns}
           loading={isLoading}
           paginated={true}
           searchable={true}
           onSearchChange={value => {
             setFilters(prev => ({ ...prev, search: value }));
             setPagination(prev => ({ ...prev, page: 1 }));
           }}
           sortable={true}
           actions={true}
           emptyMessage="No expenses found. Add your first expense to get started."
           onRefresh={refetch}
           onAdd={handleAddNew}
           onEdit={handleEdit}
           onDelete={handleDelete}
           onView={handleView}
           onRowClick={handleView}
           onExport={handleExportToExcel}
           pagination={expensesData?.pagination}
           onPageChange={handlePageChange}
           onPageSizeChange={handlePageSizeChange}
           className="shadow-lg"
         />

        {/* Add/Edit Expense Dialog */}
        <FormDialog
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          title={editingExpense ? 'Edit Expense' : 'Add New Expense'}
          description={
            editingExpense
              ? 'Update expense information in your organization.'
              : 'Add a new expense to your organization.'
          }
          onSubmit={handleSubmit(onSubmit)}
          isLoading={createMutation.isPending || updateMutation.isPending}
          isEdit={!!editingExpense}
          size="lg"
          formMethods={formMethods}
        >
          {/* Section 1: Basic Information */}
          <FormSection
            title="💰 Basic Information"
            description="Expense type, category, and basic details"
          >
            <div className="space-y-6">
              {/* Basic Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Expense Type"
                  name="expenseType"
                  type="select"
                  description="Type of expense"
                  control={formMethods.control}
                  error={errors.expenseType}
                  required={true}
                  options={expenseTypeOptions}
                  placeholder="Select expense type"
                />

                <FormField
                  label="Bill Category"
                  name="billCategory"
                  description="Category of the bill"
                  register={register}
                  error={errors.billCategory}
                  required={true}
                />
              </div>

              {/* Date and Quantity */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                 <FormField
                   label="Date"
                   name="date"
                   type="date"
                   description="Date of the expense"
                   register={register}
                   error={errors.date}
                   required={true}
                 />

                <FormField
                  label="Quantity"
                  name="quantity"
                  description="Number of items"
                  register={register}
                  error={errors.quantity}
                  required={true}
                />
              </div>
            </div>
          </FormSection>

          {/* Section 2: Financial Details */}
          <FormSection
            title="💳 Financial Details"
            description="Amount, GST, and payment information"
          >
            <div className="space-y-6">
              {/* Amount Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  label="Amount (₹)"
                  name="amount"
                  description="Total amount of the expense"
                  register={register}
                  error={errors.amount}
                  required={true}
                />

                <FormField
                  label="GST Amount (₹)"
                  name="gstAmount"
                  description="GST amount if applicable"
                  register={register}
                  error={errors.gstAmount}
                />
              </div>

              {/* GST Information */}
              <div className="grid grid-cols-1 gap-4">
                <FormField
                  label="GST Number"
                  name="gstNo"
                  description="GST number of the vendor"
                  register={register}
                  error={errors.gstNo}
                />
              </div>

              {/* Remarks */}
              <div className="grid grid-cols-1 gap-4">
                <FormField
                  label="Remarks"
                  name="remarks"
                  description="Additional notes or remarks"
                  register={register}
                  error={errors.remarks}
                >
                  <textarea
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Additional notes or remarks..."
                    rows={3}
                    {...register('remarks')}
                  />
                </FormField>
              </div>
            </div>
          </FormSection>

          {/* Section 3: Attachments */}
          <FormSection
            title="📎 Attachments"
            description="Upload supporting documents and receipts"
          >
            <div className="space-y-6">
              <FileUpload
                onUpload={handleFileUpload}
                uploading={uploading}
                acceptedFiles={['.pdf', '.jpg', '.jpeg', '.png', '.doc', '.docx']}
                maxFiles={5}
              />

              {attachments.length > 0 && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Uploaded Files:</label>
                  <div className="space-y-2">
                    {attachments.map((url, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-2 bg-gray-50 rounded"
                      >
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-gray-500" />
                          <span className="text-sm text-gray-700">{url.split('/').pop()}</span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeAttachment(index)}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </FormSection>
        </FormDialog>

                 {/* Delete Confirmation Dialog */}
         <ConfirmDialog
           open={deleteDialogOpen}
           onOpenChange={setDeleteDialogOpen}
           title="Delete Expense"
           description={`Are you sure you want to delete expense ${expenseToDelete?.billNo}? This action cannot be undone.`}
           onConfirm={confirmDelete}
           loading={deleteMutation.isPending}
         />

         {/* View Expense Dialog */}
         <FormDialog
           open={viewDialogOpen}
           onOpenChange={setViewDialogOpen}
           title={`Expense Details - ${viewingExpense?.billNo}`}
           description="View expense information and details"
           onSubmit={() => setViewDialogOpen(false)}
           isLoading={false}
           isEdit={false}
           isView={true}
           size="lg"
         >
           {viewingExpense && (
             <div className="space-y-6">
               {/* Section 1: Basic Information */}
               <FormSection
                 title="💰 Basic Information"
                 description="Expense type, category, and basic details"
               >
                 <div className="space-y-6">
                   {/* Basic Details */}
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     <div>
                       <label className="text-sm font-medium text-gray-700">Expense Type</label>
                       <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                         {(() => {
                           const Icon = getExpenseTypeIcon(viewingExpense.expenseType);
                           return (
                             <>
                               <Icon className="h-4 w-4 text-gray-500" />
                               <span className="text-gray-900">{getExpenseTypeLabel(viewingExpense.expenseType)}</span>
                             </>
                           );
                         })()}
                       </div>
                     </div>

                     <div>
                       <label className="text-sm font-medium text-gray-700">Bill Category</label>
                       <div className="mt-1 p-3 bg-gray-50 rounded-md">
                         <span className="text-gray-900">{viewingExpense.billCategory}</span>
                       </div>
                     </div>
                   </div>

                   {/* Date and Quantity */}
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     <div>
                       <label className="text-sm font-medium text-gray-700">Date</label>
                       <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                         <Calendar className="h-4 w-4 text-gray-500" />
                         <span className="text-gray-900">{formatDate(viewingExpense.date)}</span>
                       </div>
                     </div>

                     <div>
                       <label className="text-sm font-medium text-gray-700">Quantity</label>
                       <div className="mt-1 p-3 bg-gray-50 rounded-md">
                         <span className="text-gray-900">{viewingExpense.quantity}</span>
                       </div>
                     </div>
                   </div>
                 </div>
               </FormSection>

               {/* Section 2: Financial Details */}
               <FormSection
                 title="💳 Financial Details"
                 description="Amount, GST, and payment information"
               >
                 <div className="space-y-6">
                   {/* Amount Information */}
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     <div>
                       <label className="text-sm font-medium text-gray-700">Amount (₹)</label>
                       <div className="mt-1 flex items-center gap-2 p-3 bg-gray-50 rounded-md">
                         <DollarSign className="h-4 w-4 text-gray-500" />
                         <span className="text-gray-900 font-semibold">{formatCurrency(viewingExpense.amount)}</span>
                       </div>
                     </div>

                     <div>
                       <label className="text-sm font-medium text-gray-700">GST Amount (₹)</label>
                       <div className="mt-1 p-3 bg-gray-50 rounded-md">
                         <span className="text-gray-900">
                           {viewingExpense.gstAmount ? formatCurrency(viewingExpense.gstAmount) : 'Not specified'}
                         </span>
                       </div>
                     </div>
                   </div>

                   {/* GST Information */}
                   <div className="grid grid-cols-1 gap-4">
                     <div>
                       <label className="text-sm font-medium text-gray-700">GST Number</label>
                       <div className="mt-1 p-3 bg-gray-50 rounded-md">
                         <span className="text-gray-900">
                           {viewingExpense.gstNo || 'Not specified'}
                         </span>
                       </div>
                     </div>
                   </div>

                   {/* Remarks */}
                   {viewingExpense.remarks && (
                     <div className="grid grid-cols-1 gap-4">
                       <div>
                         <label className="text-sm font-medium text-gray-700">Remarks</label>
                         <div className="mt-1 p-3 bg-gray-50 rounded-md">
                           <span className="text-gray-900">{viewingExpense.remarks}</span>
                         </div>
                       </div>
                     </div>
                   )}
                 </div>
               </FormSection>

               {/* Section 3: Attachments */}
               {viewingExpense.attachments && viewingExpense.attachments.length > 0 && (
                 <FormSection
                   title="📎 Attachments"
                   description="Supporting documents and receipts"
                 >
                   <div className="space-y-4">
                     <div className="space-y-2">
                       <label className="text-sm font-medium">Uploaded Files:</label>
                       <div className="space-y-2">
                         {viewingExpense.attachments.map((url, index) => (
                           <div
                             key={index}
                             className="flex items-center justify-between p-3 bg-gray-50 rounded-md"
                           >
                             <div className="flex items-center gap-2">
                               <FileText className="h-4 w-4 text-gray-500" />
                               <span className="text-sm text-gray-700">{url.split('/').pop()}</span>
                             </div>
                             <Button
                               type="button"
                               variant="outline"
                               size="sm"
                               onClick={() => window.open(url, '_blank')}
                             >
                               <Download className="h-4 w-4 mr-1" />
                               Download
                             </Button>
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
    </Layout>
  );
}