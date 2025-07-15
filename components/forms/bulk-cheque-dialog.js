import React, { useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { FormDialog } from './enhanced-dialog';
import { FormField, FormSection } from './form-field';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import {
  Receipt,
  DollarSign,
  User,
  Building2,
  Calendar,
  Plus,
  Trash2,
  Copy,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';

const bulkChequeSchema = z.object({
  departmentId: z.string().min(1, 'Department is required'),
  employeeId: z.string().min(1, 'Employee is required'),
  bankName: z.string().min(1, 'Bank name is required'),
  issueDate: z.string().min(1, 'Issue date is required'),
  status: z.enum(['CANCELLED', 'PASS', 'REVERT', 'HOLD']),
  cheques: z
    .array(
      z.object({
        chequeNo: z.string().min(1, 'Cheque number is required'),
        amount: z
          .string()
          .min(1, 'Amount is required')
          .refine(
            val => !isNaN(parseFloat(val)) && parseFloat(val) > 0,
            'Amount must be a positive number'
          ),
        payeeName: z.string().min(1, 'Payee name is required'),
      })
    )
    .min(1, 'At least one cheque is required'),
});

export function BulkChequeDialog({
  open,
  onOpenChange,
  employees,
  departments,
  onSubmit,
  isLoading,
}) {
  const [selectedDepartment, setSelectedDepartment] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [showPreview, setShowPreview] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    formState: { errors, isValid },
  } = useForm({
    resolver: zodResolver(bulkChequeSchema),
    defaultValues: {
      departmentId: '',
      employeeId: '',
      bankName: '',
      issueDate: '',
      status: 'HOLD',
      cheques: [{ chequeNo: '', amount: '', payeeName: '' }],
    },
  });

  const { fields, append, remove, update } = useFieldArray({
    control,
    name: 'cheques',
  });

  // Reset form when dialog opens/closes
  React.useEffect(() => {
    if (!open) {
      reset({
        departmentId: '',
        employeeId: '',
        bankName: '',
        issueDate: '',
        status: 'HOLD',
        cheques: [{ chequeNo: '', amount: '', payeeName: '' }],
      });
      setSelectedDepartment(null);
      setSelectedEmployee(null);
      setShowPreview(false);
    }
  }, [open, reset]);

  const watchedValues = watch();
  const totalAmount =
    watchedValues.cheques?.reduce((sum, cheque) => sum + (parseFloat(cheque.amount) || 0), 0) || 0;

  const handleDepartmentChange = departmentId => {
    setSelectedDepartment(departmentId);
    setValue('departmentId', departmentId);
    // Reset employee selection when department changes
    setValue('employeeId', '');
    setSelectedEmployee(null);
  };

  const handleEmployeeChange = employeeId => {
    const employee = employees?.find(emp => emp.id === employeeId);
    setSelectedEmployee(employee);
    setValue('employeeId', employeeId);
  };

  const addCheque = () => {
    append({ chequeNo: '', amount: '', payeeName: '' });
  };

  const removeCheque = index => {
    if (fields.length > 1) {
      remove(index);
    }
  };

  const duplicateCheque = index => {
    const chequeToDuplicate = watchedValues.cheques[index];
    append({
      chequeNo: `${chequeToDuplicate.chequeNo}_copy`,
      amount: chequeToDuplicate.amount,
      payeeName: chequeToDuplicate.payeeName,
    });
  };

  const handleFormSubmit = data => {
    const submitData = {
      ...data,
      cheques: data.cheques.map(cheque => ({
        ...cheque,
        amount: parseFloat(cheque.amount),
        allocatedEmployeeId: data.employeeId,
        bankName: data.bankName,
        issueDate: data.issueDate,
        status: data.status,
      })),
    };
    onSubmit(submitData);

    // Reset form after successful submission
    reset({
      employeeId: '',
      bankName: '',
      issueDate: '',
      status: 'HOLD',
      cheques: [{ chequeNo: '', amount: '', payeeName: '' }],
    });
    setSelectedEmployee(null);
  };

  const departmentOptions =
    departments?.map(dept => ({
      value: dept.id,
      label: dept.name,
      description: `${dept.employees?.length || 0} employees`,
      icon: Building2,
    })) || [];

  const employeeOptions = selectedDepartment
    ? employees
        ?.filter(emp => emp.departmentId === selectedDepartment)
        .map(emp => ({
          value: emp.id,
          label: emp.name,
          description: emp.department?.name || 'No Department',
          icon: User,
        })) || []
    : [];

  const statusOptions = [
    { value: 'HOLD', label: 'On Hold', icon: Calendar },
    { value: 'PASS', label: 'Passed', icon: CheckCircle },
    { value: 'REVERT', label: 'Reverted', icon: AlertCircle },
    { value: 'CANCELLED', label: 'Cancelled', icon: Trash2 },
  ];

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Create Multiple Cheques"
      description="Create multiple cheques for a specific employee efficiently"
      onSubmit={handleSubmit(handleFormSubmit)}
      onCancel={() => {
        reset({
          employeeId: '',
          bankName: '',
          issueDate: '',
          status: 'HOLD',
          cheques: [{ chequeNo: '', amount: '', payeeName: '' }],
        });
        setSelectedEmployee(null);
        setShowPreview(false);
      }}
      submitLabel="Create All Cheques"
      isLoading={isLoading}
      size="xl"
    >
      <div className="space-y-6">
        {/* Department and Employee Selection */}
        <FormSection
          title="Department & Employee Assignment"
          description="First select a department, then choose an employee from that department"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              label="Department"
              name="departmentId"
              type="select"
              placeholder="Select department"
              control={control}
              options={departmentOptions}
              error={errors.departmentId}
              required={true}
              icon={Building2}
              onChange={handleDepartmentChange}
            />
            <FormField
              label="Assigned Employee"
              name="employeeId"
              type="select"
              placeholder={selectedDepartment ? 'Select employee' : 'Select department first'}
              control={control}
              options={employeeOptions}
              error={errors.employeeId}
              required={true}
              icon={User}
              onChange={handleEmployeeChange}
              disabled={!selectedDepartment}
            />
          </div>
          {selectedEmployee && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
              <div className="flex items-center gap-3">
                <User className="h-5 w-5 text-blue-600" />
                <div>
                  <div className="font-medium text-blue-900">{selectedEmployee.name}</div>
                  <div className="text-sm text-blue-700">
                    {selectedEmployee.department?.name || 'No Department'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </FormSection>

        {/* Common Details */}
        <FormSection title="Common Details" description="These details will apply to all cheques">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
            />
          </div>
        </FormSection>

        {/* Cheques List */}
        <FormSection
          title="Cheque Details"
          description={`Add individual cheque information (${fields.length} cheques)`}
        >
          <div className="space-y-4">
            {fields.map((field, index) => (
              <Card
                key={field.id}
                className="p-4 border-2 border-gray-100 hover:border-blue-200 transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                      Cheque #{index + 1}
                    </Badge>
                    {errors.cheques?.[index] && (
                      <Badge variant="destructive" className="text-xs">
                        Has errors
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => duplicateCheque(index)}
                      className="h-8 px-2"
                    >
                      <Copy className="h-3 w-3 mr-1" />
                      Duplicate
                    </Button>
                    {fields.length > 1 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => removeCheque(index)}
                        className="h-8 px-2 text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    label="Cheque Number"
                    name={`cheques.${index}.chequeNo`}
                    type="text"
                    placeholder="Enter cheque number"
                    register={register}
                    error={errors.cheques?.[index]?.chequeNo}
                    required={true}
                    icon={Receipt}
                  />
                  <FormField
                    label="Amount"
                    name={`cheques.${index}.amount`}
                    type="number"
                    placeholder="Enter amount"
                    register={register}
                    error={errors.cheques?.[index]?.amount}
                    required={true}
                    icon={DollarSign}
                  />
                  <FormField
                    label="Payee Name"
                    name={`cheques.${index}.payeeName`}
                    type="text"
                    placeholder="Enter payee name"
                    register={register}
                    error={errors.cheques?.[index]?.payeeName}
                    required={true}
                    icon={User}
                  />
                </div>
              </Card>
            ))}

            <Button
              type="button"
              variant="outline"
              onClick={addCheque}
              className="w-full border-dashed border-2 border-gray-300 hover:border-blue-400 hover:bg-blue-50"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Another Cheque
            </Button>
          </div>
        </FormSection>

        {/* Summary */}
        <FormSection title="Summary" description="Review the details before creating">
          <div className="bg-gray-50 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Total Cheques:</span>
              <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                {fields.length}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Total Amount:</span>
              <span className="font-semibold text-lg text-green-600">
                ${totalAmount.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Assigned Employee:</span>
              <span className="font-medium text-gray-900">
                {selectedEmployee?.name || 'Not selected'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Bank:</span>
              <span className="font-medium text-gray-900">
                {watchedValues.bankName || 'Not specified'}
              </span>
            </div>
          </div>
        </FormSection>
      </div>
    </FormDialog>
  );
}
