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
                className={`
                    ${sizeClasses[size]} 
                    max-h-[90vh] overflow-y-auto
                    bg-white/95 backdrop-blur-sm border-0 shadow-2xl
                    animate-in fade-in-0 zoom-in-95 duration-200
                    ${className}
                `}
            >
                <DialogHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 -m-6 p-6 mb-6 border-b border-blue-100">
                    <div className="flex items-center justify-between">
                        <div className="flex-1">
                            <DialogTitle className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                                {title}
                                <div className="h-2 w-2 bg-blue-500 rounded-full animate-pulse"></div>
                            </DialogTitle>
                            {description && (
                                <DialogDescription className="text-gray-600 mt-2">
                                    {description}
                                </DialogDescription>
                            )}
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onOpenChange(false)}
                            className="hover:bg-red-50 hover:text-red-600 transition-colors duration-200"
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                </DialogHeader>

                <div className="space-y-6">{children}</div>

                {footer && (
                    <div className="flex justify-end space-x-2 pt-6 border-t border-gray-200">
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

    return (
        <EnhancedDialog
            open={open}
            onOpenChange={onOpenChange}
            title={title}
            description={description}
            size={size}
            className={className}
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
                        type="submit"
                        form="form-dialog"
                        disabled={isLoading}
                        className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105"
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
            }
        >
            {formMethods ? (
                <FormProvider {...formMethods}>
                    <form
                        id="form-dialog"
                        onSubmit={handleSubmit}
                        className="space-y-6"
                    >
                        {children}
                    </form>
                </FormProvider>
            ) : (
                <form
                    id="form-dialog"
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
