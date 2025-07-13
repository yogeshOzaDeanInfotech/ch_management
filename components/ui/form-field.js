import React from "react";
import { Controller } from "react-hook-form";
import { Label } from "./label";
import { Input } from "./input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "./select";
import { AlertCircle, Check } from "lucide-react";

export function FormField({
    label,
    name,
    type = "text",
    placeholder,
    register,
    control, // 🆕 add this
    error,
    required = false,
    options = [],
    value,
    onChange,
    disabled = false,
    className = "",
    icon: Icon,
    description,
    ...props
}) {
    const hasError = !!error;
    const isValid = !hasError && value;

    const renderInput = () => {
        if (type === "select" && control) {
            return (
                <Controller
                    name={name}
                    control={control}
                    render={({ field }) => (
                        <Select
                            value={field.value}
                            onValueChange={(val) => field.onChange(val)}
                            disabled={disabled}
                        >
                            <SelectTrigger
                                className={`
                                    transition-all duration-200 
                                    ${
                                        hasError
                                            ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                                            : isValid
                                            ? "border-green-500 focus:border-green-500 focus:ring-green-500"
                                            : "border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                                    }
                                    ${
                                        disabled
                                            ? "opacity-50 cursor-not-allowed"
                                            : ""
                                    }
                                `}
                            >
                                <SelectValue placeholder={placeholder} />
                            </SelectTrigger>
                            <SelectContent>
                                {options.map((option) => (
                                    <SelectItem
                                        key={option.value}
                                        value={option.value}
                                    >
                                        {option.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                />
            );
        }

        return (
            <div className="relative">
                {Icon && (
                    <div className="absolute left-3 top-1/2 transform -translate-y-1/2 z-10">
                        <Icon className="h-4 w-4 text-gray-400" />
                    </div>
                )}
                <Input
                    type={type}
                    placeholder={placeholder}
                    disabled={disabled}
                    {...(register ? register(name) : { value, onChange })}
                    className={`
                        transition-all duration-200 
                        ${Icon ? "pl-10" : ""}
                        ${
                            hasError
                                ? "border-red-500 focus:border-red-500 focus:ring-red-500 bg-red-50"
                                : isValid
                                ? "border-green-500 focus:border-green-500 focus:ring-green-500 bg-green-50"
                                : "border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                        }
                        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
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
                    ${hasError ? "text-red-700" : "text-gray-700"}
                `}
            >
                {label}
                {required && <span className="text-red-500">*</span>}
            </Label>

            {description && (
                <p className="text-sm text-gray-500 -mt-1">{description}</p>
            )}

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

export function FormSection({ title, description, children, className = "" }) {
    return (
        <div className={`space-y-4 ${className}`}>
            {title && (
                <div className="border-b border-gray-200 pb-2">
                    <h3 className="text-lg font-semibold text-gray-800">
                        {title}
                    </h3>
                    {description && (
                        <p className="text-sm text-gray-600">{description}</p>
                    )}
                </div>
            )}
            <div className="space-y-4">{children}</div>
        </div>
    );
}
