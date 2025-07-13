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
    className = "",
}) {
    const [preview, setPreview] = useState(value);
    const [fileType, setFileType] = useState("");
    const [fileName, setFileName] = useState("");
    const [isDragging, setIsDragging] = useState(false);
    const [loading, setLoading] = useState(false);
    const [showPreview, setShowPreview] = useState(!!value);
    const fileInputRef = useRef(null);

    React.useEffect(() => {
        if (value) {
            setPreview(value);
            setShowPreview(true);
            // Try to determine file type from URL extension
            const extension = value.split(".").pop()?.toLowerCase();
            setFileType(extension);
            setFileName(value.split("/").pop() || "Document");
        } else {
            setPreview("");
            setFileType("");
            setFileName("");
            setShowPreview(false);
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
        setLoading(true);

        console.log(
            "Uploading file:",
            file.name,
            "Type:",
            file.type,
            "Size:",
            file.size
        );

        // Create preview for images immediately
        if (file.type.startsWith("image/")) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const previewUrl = e.target.result;
                console.log(
                    "Setting preview from FileReader:",
                    previewUrl ? "success" : "failed"
                );
                setPreview(previewUrl);
                setShowPreview(true);
            };
            reader.readAsDataURL(file);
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
                throw new Error(
                    `Upload failed with status: ${response.status}`
                );
            }

            const data = await response.json();
            console.log("Upload response:", data);

            const uploadedUrl = data.urls?.[0] || data.url;
            console.log("Uploaded URL:", uploadedUrl);

            if (!uploadedUrl) {
                throw new Error("No URL returned from upload");
            }

            // Update the form with the uploaded URL
            onChange(uploadedUrl);

            // For images, update preview to use the uploaded URL
            if (file.type.startsWith("image/")) {
                console.log("Updating preview to uploaded URL:", uploadedUrl);
                setPreview(uploadedUrl);
                setShowPreview(true);
            } else {
                setShowPreview(true);
            }

            toast.success("Document uploaded successfully");
        } catch (error) {
            console.error("Upload error:", error);
            toast.error(`Failed to upload document: ${error.message}`);
            // Reset preview on error but keep existing value if any
            if (value) {
                setPreview(value);
                setShowPreview(true);
            } else {
                setPreview(null);
                setShowPreview(false);
            }
        } finally {
            setLoading(false);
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
                    <label className="text-sm font-medium text-gray-900">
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
                <Card className="border border-gray-200 bg-white">
                    <CardContent className="p-4">
                        <div className="flex items-start gap-4">
                            <div className="flex-shrink-0">
                                {isImage ? (
                                    <div className="relative">
                                        <img
                                            src={preview}
                                            alt="Document preview"
                                            className="w-24 h-24 object-cover rounded-lg border-2 border-gray-200 shadow-sm"
                                            onError={(e) => {
                                                console.error(
                                                    "Image failed to load:",
                                                    preview
                                                );
                                                e.target.style.display = "none";
                                            }}
                                        />
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="secondary"
                                            onClick={openPreview}
                                            className="absolute -top-2 -right-2 h-7 w-7 p-0 bg-white border border-gray-300 shadow-sm hover:shadow-md"
                                        >
                                            <Eye className="h-3 w-3" />
                                        </Button>
                                    </div>
                                ) : isPDF ? (
                                    <div className="w-24 h-24 bg-red-50 border-2 border-red-200 rounded-lg flex items-center justify-center">
                                        <FileText className="h-10 w-10 text-red-600" />
                                    </div>
                                ) : (
                                    <div className="w-24 h-24 bg-gray-50 border-2 border-gray-200 rounded-lg flex items-center justify-center">
                                        <FileText className="h-10 w-10 text-gray-400" />
                                    </div>
                                )}
                            </div>

                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-gray-900 truncate">
                                    {fileName}
                                </p>
                                <p className="text-xs text-gray-500 uppercase mt-1">
                                    {fileType} file
                                </p>

                                <div className="flex gap-2 mt-3">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={openPreview}
                                        className="h-8 px-3 text-xs"
                                    >
                                        <Eye className="h-3 w-3 mr-1" />
                                        View
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={handleButtonClick}
                                        className="h-8 px-3 text-xs"
                                    >
                                        <Upload className="h-3 w-3 mr-1" />
                                        Replace
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={handleRemove}
                                        disabled={loading}
                                        className="h-8 px-3 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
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
            {!(preview && showPreview) && (
                <Card
                    className={`border-2 border-dashed transition-all cursor-pointer ${
                        isDragging
                            ? "border-blue-400 bg-blue-50"
                            : "border-gray-300 hover:border-gray-400 bg-gray-50 hover:bg-gray-100"
                    }`}
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onClick={handleButtonClick}
                >
                    <CardContent className="p-6">
                        <div className="text-center space-y-3">
                            <div className="flex justify-center">
                                <div
                                    className={`w-12 h-12 rounded-full flex items-center justify-center ${
                                        isDragging
                                            ? "bg-blue-100"
                                            : "bg-gray-100"
                                    }`}
                                >
                                    <Upload
                                        className={`w-6 h-6 ${
                                            isDragging
                                                ? "text-blue-500"
                                                : "text-gray-400"
                                        }`}
                                    />
                                </div>
                            </div>

                            <div>
                                <p className="text-sm font-medium text-gray-700">
                                    {isDragging
                                        ? `Drop your ${label.toLowerCase()} here`
                                        : `Upload ${label}`}
                                </p>
                                <p className="text-xs text-gray-500 mt-1">
                                    Drag and drop or click to browse
                                </p>
                            </div>

                            <div className="text-xs text-gray-500">
                                <p>
                                    Accepted formats: PDF, JPG, PNG up to{" "}
                                    {maxSize} MB
                                </p>
                            </div>

                            {loading && (
                                <div className="flex items-center justify-center mt-2">
                                    <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mr-2" />
                                    <span className="text-sm text-blue-600">
                                        Uploading...
                                    </span>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            )}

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
