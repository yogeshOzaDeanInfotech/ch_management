import React from "react";
import { FormProvider } from "react-hook-form";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "../ui/dialog";
import { Button } from "../ui/button";
import { X, Save, Plus, Edit, Loader2 } from "lucide-react";

export function EnhancedDialog({
    open,
    onOpenChange,
    title,
    description,
    children,
    footer,
    size = "default",
    className = "",
}) {
    const sizeClasses = {
        sm: "max-w-md",
        default: "max-w-2xl",
        lg: "max-w-4xl",
        xl: "max-w-6xl",
        full: "max-w-[95vw]",
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className={`${sizeClasses[size]} max-h-[95vh] flex flex-col ${className}`}
            >
                {/* Header */}
                <DialogHeader className="flex-shrink-0 border-b border-gray-200 pb-4">
                    <div className="flex items-center justify-between">
                        <div className="flex-1">
                            <DialogTitle className="text-lg font-semibold text-gray-900">
                                {title}
                            </DialogTitle>
                            {description && (
                                <DialogDescription className="text-gray-600 mt-1 text-sm">
                                    {description}
                                </DialogDescription>
                            )}
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onOpenChange(false)}
                            className="hover:bg-gray-100 -mr-2"
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                </DialogHeader>

                {/* Content */}
                <div className="flex-1 overflow-y-auto py-4">{children}</div>

                {/* Footer */}
                {footer && (
                    <div className="flex-shrink-0 border-t border-gray-200 pt-4 flex justify-end space-x-3">
                        {footer}
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}

export function FormDialog({
    open,
    onOpenChange,
    title,
    description,
    children,
    onSubmit,
    onCancel,
    submitLabel = "Save",
    cancelLabel = "Cancel",
    isLoading = false,
    isEdit = false,
    isView = false,
    size = "default",
    className = "",
    formMethods,
}) {
    const handleSubmit = (e) => {
        e.preventDefault();
        onSubmit?.(e);
    };

    const handleCancel = () => {
        onCancel?.();
        onOpenChange(false);
    };

    const footer = !isView ? (
        <>
            <Button
                type="button"
                variant="outline"
                onClick={handleCancel}
                disabled={isLoading}
                className="border-gray-300 hover:bg-gray-50 text-gray-700"
            >
                {cancelLabel}
            </Button>
            <Button
                type="submit"
                form="student-form"
                disabled={isLoading}
                className="bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
            >
                {isLoading ? (
                    <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        {isEdit ? "Updating..." : "Creating..."}
                    </>
                ) : (
                    <>
                        {isEdit ? (
                            <Edit className="h-4 w-4 mr-2" />
                        ) : (
                            <Plus className="h-4 w-4 mr-2" />
                        )}
                        {submitLabel}
                    </>
                )}
            </Button>
        </>
    ) : null;

    return (
        <EnhancedDialog
            open={open}
            onOpenChange={onOpenChange}
            title={title}
            description={description}
            size={size}
            className={className}
            footer={footer}
        >
            {formMethods ? (
                <FormProvider {...formMethods}>
                    <form
                        id="student-form"
                        onSubmit={handleSubmit}
                        className="space-y-6"
                    >
                        {children}
                    </form>
                </FormProvider>
            ) : (
                <form
                    id="student-form"
                    onSubmit={handleSubmit}
                    className="space-y-6"
                >
                    {children}
                </form>
            )}
        </EnhancedDialog>
    );
}

export function ConfirmDialog({
    open,
    onOpenChange,
    title,
    description,
    onConfirm,
    onCancel,
    confirmLabel = "Confirm",
    cancelLabel = "Cancel",
    isLoading = false,
    variant = "destructive",
    icon: Icon,
}) {
    const handleConfirm = () => {
        onConfirm?.();
    };

    const handleCancel = () => {
        onCancel?.();
        onOpenChange(false);
    };

    const variantStyles = {
        destructive:
            "from-red-600 to-red-700 hover:from-red-700 hover:to-red-800",
        default:
            "from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700",
        warning:
            "from-yellow-600 to-orange-600 hover:from-yellow-700 hover:to-orange-700",
    };

    return (
        <EnhancedDialog
            open={open}
            onOpenChange={onOpenChange}
            title={title}
            description={description}
            size="sm"
            footer={
                <>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleCancel}
                        disabled={isLoading}
                        className="hover:bg-gray-50 transition-colors duration-200"
                    >
                        {cancelLabel}
                    </Button>
                    <Button
                        type="button"
                        onClick={handleConfirm}
                        disabled={isLoading}
                        className={`bg-gradient-to-r ${variantStyles[variant]} text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105`}
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Processing...
                            </>
                        ) : (
                            <>
                                {Icon && <Icon className="h-4 w-4 mr-2" />}
                                {confirmLabel}
                            </>
                        )}
                    </Button>
                </>
            }
        >
            <div className="text-center py-4">
                {Icon && (
                    <div className="mx-auto mb-4 w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center">
                        <Icon className="h-8 w-8 text-gray-600" />
                    </div>
                )}
                <p className="text-gray-600">{description}</p>
            </div>
        </EnhancedDialog>
    );
}
