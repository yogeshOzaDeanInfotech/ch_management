import React from 'react';
import { Controller } from 'react-hook-form';
import { Label } from '../ui/label';
import { Input } from '../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { AlertCircle, Check } from 'lucide-react';

// Helper function to format currency for display
const formatCurrencyForDisplay = value => {
  if (!value) return '';
  const numValue = parseFloat(value);
  if (isNaN(numValue)) return value;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(numValue);
};

// Helper function to parse currency input
const parseCurrencyInput = value => {
  if (!value) return '';
  // Remove all non-digit characters except decimal point
  const cleaned = value.replace(/[^\d.]/g, '');
  // Ensure only one decimal point
  const parts = cleaned.split('.');
  if (parts.length > 2) {
    return parts[0] + '.' + parts.slice(1).join('');
  }
  return cleaned;
};

export function FormField({
  label,
  name,
  type = 'text',
  placeholder,
  register,
  control,
  error,
  required = false,
  options = [],
  value,
  onChange,
  disabled = false,
  className = '',
  icon: Icon,
  description,
  ...props
}) {
  const hasError = !!error;
  const isValid = !hasError && value;

  const renderInput = () => {
    if (type === 'select' && control) {
      return (
        <Controller
          name={name}
          control={control}
          render={({ field }) => (
            <div className="relative">
              {Icon && (
                <div className="absolute left-3 top-1/2 transform -translate-y-1/2 z-10">
                  <Icon className="h-4 w-4 text-slate-500" />
                </div>
              )}
              <Select
                value={field.value}
                onValueChange={val => {
                  field.onChange(val);
                  if (onChange) {
                    onChange(val);
                  }
                }}
                disabled={disabled}
              >
                <SelectTrigger
                  className={`
                                        w-full transition-all duration-200
                                        ${Icon ? 'pl-10' : ''}
                                        ${
                                          hasError
                                            ? '!border-red-500 ring-red-200 !bg-red-50'
                                            : isValid
                                            ? '!border-green-500 ring-green-200 !bg-green-50'
                                            : 'hover:border-slate-300'
                                        }
                                        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
                                        ${className}
                                    `}
                >
                  <SelectValue placeholder={placeholder} />
                </SelectTrigger>
                <SelectContent className="bg-white border-slate-200 shadow-lg">
                  {options.map(option => (
                    <SelectItem key={option.value} value={option.value} className="cursor-pointer">
                      <div className="flex items-center gap-2">
                        {option.icon && <option.icon className="h-4 w-4 text-slate-500" />}
                        <span className="font-medium">{option.label}</span>
                        {option.description && (
                          <span className="text-xs text-slate-500 ml-2">{option.description}</span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        />
      );
    }

    // Handle currency input type
    if (type === 'currency' && control) {
      return (
        <Controller
          name={name}
          control={control}
          render={({ field }) => (
            <div className="relative">
              {Icon && (
                <div className="absolute left-3 top-1/2 transform -translate-y-1/2 z-10">
                  <Icon className="h-4 w-4 text-gray-500" />
                </div>
              )}
              <Input
                type="text"
                placeholder={placeholder || 'Enter amount'}
                disabled={disabled}
                value={formatCurrencyForDisplay(field.value)}
                onChange={e => {
                  const rawValue = parseCurrencyInput(e.target.value);
                  field.onChange(rawValue);
                  if (onChange) {
                    onChange(rawValue);
                  }
                }}
                onBlur={e => {
                  const rawValue = parseCurrencyInput(e.target.value);
                  if (rawValue) {
                    field.onChange(rawValue);
                  }
                }}
                className={`
                                    transition-all duration-200 
                                    ${Icon ? 'pl-10' : ''}
                                    ${
                                      hasError
                                        ? 'border-red-500 focus:border-red-500 focus:ring-red-500 bg-red-50'
                                        : isValid
                                        ? 'border-green-500 focus:border-green-500 focus:ring-green-500 bg-green-50'
                                        : 'border-gray-300 hover:border-gray-400 focus:border-blue-500 focus:ring-blue-500'
                                    }
                                    ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
                                    ${className}
                                `}
                {...props}
              />
              {isValid && (
                <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                  <Check className="h-4 w-4 text-green-500" />
                </div>
              )}
            </div>
          )}
        />
      );
    }

    return (
      <div className="relative">
        {Icon && (
          <div className="absolute left-3 top-1/2 transform -translate-y-1/2 z-10">
            <Icon className="h-4 w-4 text-gray-500" />
          </div>
        )}
        <Input
          type={type}
          placeholder={placeholder}
          disabled={disabled}
          {...(register ? register(name) : { value, onChange })}
          className={`
                        transition-all duration-200 
                        ${Icon ? 'pl-10' : ''}
                        ${
                          hasError
                            ? 'border-red-500 focus:border-red-500 focus:ring-red-500 bg-red-50'
                            : isValid
                            ? 'border-green-500 focus:border-green-500 focus:ring-green-500 bg-green-50'
                            : 'border-gray-300 hover:border-gray-400 focus:border-blue-500 focus:ring-blue-500'
                        }
                        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
                        ${className}
                    `}
          {...props}
        />
        {isValid && (
          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
            <Check className="h-4 w-4 text-green-500" />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-2">
      <Label
        htmlFor={name}
        className={`text-sm font-medium flex items-center gap-2
                    ${hasError ? 'text-red-700' : 'text-gray-700'}
                `}
      >
        {label}
        {required && <span className="text-red-500 font-medium text-sm">*</span>}
      </Label>

      {description && <p className="text-sm text-gray-500 -mt-1">{description}</p>}

      {renderInput()}

      {hasError && (
        <div className="flex items-center gap-2 text-sm text-red-600 animate-in slide-in-from-left-1">
          <AlertCircle className="h-4 w-4" />
          <span>{error.message}</span>
        </div>
      )}
    </div>
  );
}

export function FormSection({ title, description, children, className = '' }) {
  return (
    <div className={`space-y-4 ${className}`}>
      {title && (
        <div className="pb-3">
          <h3 className="text-base font-medium text-gray-900">{title}</h3>
          {description && <p className="text-sm text-gray-500 mt-1">{description}</p>}
        </div>
      )}
      <div className="space-y-4">{children}</div>
    </div>
  );
}
