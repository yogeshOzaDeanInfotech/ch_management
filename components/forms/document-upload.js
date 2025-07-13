import React, { useState, useRef } from "react";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";
import {
    Upload,
    X,
    FileText,
    Eye,
    Download,
    Image as ImageIcon,
} from "lucide-react";
import { toast } from "react-toastify";

export function DocumentUpload({
    value = "",
    onChange,
    label = "Upload Document",
    description = "Upload document",
    accept = "*/*",
    maxSize = 5, // in MB
    loading = false,
    className = "",
    showPreview = true,
}) {
    const [preview, setPreview] = useState(value);
    const [fileType, setFileType] = useState("");
    const [fileName, setFileName] = useState("");
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef(null);

    React.useEffect(() => {
        if (value) {
            setPreview(value);
            // Try to determine file type from URL extension
            const extension = value.split(".").pop()?.toLowerCase();
            setFileType(extension);
            setFileName(value.split("/").pop() || "Document");
        }
    }, [value]);

    const handleFileSelect = async (file) => {
        if (!file) return;

        // Validate file size
        if (file.size > maxSize * 1024 * 1024) {
            toast.error(`File size must be less than ${maxSize}MB`);
            return;
        }

        const fileExtension = file.name.split(".").pop()?.toLowerCase();
        setFileType(fileExtension);
        setFileName(file.name);

        // Create preview for images
        if (file.type.startsWith("image/")) {
            const reader = new FileReader();
            reader.onload = (e) => {
                setPreview(e.target.result);
            };
            reader.readAsDataURL(file);
        } else {
            setPreview(""); // No preview for non-images
        }

        // Upload file
        try {
            const formData = new FormData();
            formData.append("file", file);

            const response = await fetch("/api/upload", {
                method: "POST",
                body: formData,
            });

            if (!response.ok) {
                throw new Error("Upload failed");
            }

            const data = await response.json();
            const uploadedUrl = data.urls?.[0] || data.url;
            onChange(uploadedUrl);
            setPreview(uploadedUrl);
            toast.success("Document uploaded successfully");
        } catch (error) {
            console.error("Upload error:", error);
            toast.error("Failed to upload document");
            setPreview(value); // Reset preview on error
        }
    };

    const handleFileInputChange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            handleFileSelect(file);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) {
            handleFileSelect(file);
        }
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleRemove = () => {
        setPreview("");
        setFileType("");
        setFileName("");
        onChange("");
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const handleButtonClick = () => {
        fileInputRef.current?.click();
    };

    const isImage =
        fileType && ["jpg", "jpeg", "png", "gif", "webp"].includes(fileType);
    const isPDF = fileType === "pdf";

    const openPreview = () => {
        if (preview) {
            window.open(preview, "_blank");
        }
    };

    return (
        <div className={`space-y-4 ${className}`}>
            {label && (
                <div>
                    <label className="text-sm font-medium text-gray-700">
                        {label}
                    </label>
                    {description && (
                        <p className="text-sm text-gray-500 mt-1">
                            {description}
                        </p>
                    )}
                </div>
            )}

            {/* File Preview */}
            {preview && showPreview && (
                <Card className="border border-gray-200">
                    <CardContent className="p-4">
                        <div className="flex items-start gap-4">
                            <div className="flex-shrink-0">
                                {isImage ? (
                                    <div className="relative">
                                        <img
                                            src={preview}
                                            alt="Document preview"
                                            className="w-20 h-20 object-cover rounded-md border border-gray-200"
                                        />
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="secondary"
                                            onClick={openPreview}
                                            className="absolute -top-2 -right-2 h-6 w-6 p-0"
                                        >
                                            <Eye className="h-3 w-3" />
                                        </Button>
                                    </div>
                                ) : isPDF ? (
                                    <div className="w-20 h-20 bg-red-50 border border-red-200 rounded-md flex items-center justify-center">
                                        <FileText className="h-8 w-8 text-red-600" />
                                    </div>
                                ) : (
                                    <div className="w-20 h-20 bg-gray-50 border border-gray-200 rounded-md flex items-center justify-center">
                                        <FileText className="h-8 w-8 text-gray-400" />
                                    </div>
                                )}
                            </div>

                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-gray-900 truncate">
                                    {fileName}
                                </p>
                                <p className="text-xs text-gray-500 uppercase">
                                    {fileType} file
                                </p>

                                <div className="flex gap-2 mt-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={openPreview}
                                        className="h-7 px-2 text-xs"
                                    >
                                        <Eye className="h-3 w-3 mr-1" />
                                        View
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={handleRemove}
                                        disabled={loading}
                                        className="h-7 px-2 text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
                                    >
                                        <X className="h-3 w-3 mr-1" />
                                        Remove
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Upload Area */}
            <Card
                className={`border-2 border-dashed transition-all cursor-pointer ${
                    isDragging
                        ? "border-blue-400 bg-blue-50"
                        : "border-gray-300 hover:border-gray-400"
                }`}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onClick={handleButtonClick}
            >
                <CardContent className="p-6">
                    <div className="text-center space-y-3">
                        <div className="flex justify-center">
                            <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
                                <Upload className="w-5 h-5 text-gray-400" />
                            </div>
                        </div>

                        <div>
                            <p className="text-sm font-medium text-gray-700">
                                {preview
                                    ? "Replace document"
                                    : "Upload document"}
                            </p>
                            <p className="text-xs text-gray-500 mt-1">
                                Drag and drop or click to browse
                            </p>
                        </div>

                        <div className="text-xs text-gray-500">
                            <p>
                                Accepted formats: PDF, JPG, PNG up to {maxSize}
                                MB
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <input
                ref={fileInputRef}
                type="file"
                accept={accept}
                onChange={handleFileInputChange}
                className="hidden"
                disabled={loading}
            />
        </div>
    );
}
