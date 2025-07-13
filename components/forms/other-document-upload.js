import React, { useState, useRef } from "react";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import {
    Upload,
    X,
    FileText,
    Eye,
    Image as ImageIcon,
    Edit3,
    Plus,
} from "lucide-react";
import { toast } from "react-toastify";

export function OtherDocumentUpload({
    value = [],
    onChange,
    label = "Other Documents",
    description = "Upload additional documents",
    maxSize = 5, // in MB
    className = "",
}) {
    const [loading, setLoading] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef(null);

    const handleFileSelect = async (file, customDescription = "") => {
        if (!file) return;

        // Validate file size
        if (file.size > maxSize * 1024 * 1024) {
            toast.error(`File size must be less than ${maxSize}MB`);
            return;
        }

        setLoading(true);

        try {
            console.log(
                "Uploading other document:",
                file.name,
                "Type:",
                file.type,
                "Size:",
                file.size
            );

            // Upload file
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

            // Create new document object
            const newDocument = {
                id: Date.now().toString(),
                url: uploadedUrl,
                fileName: file.name,
                fileType: file.type,
                fileExtension: file.name.split(".").pop()?.toLowerCase(),
                description:
                    customDescription || file.name.replace(/\.[^/.]+$/, ""), // Remove extension from default description
                uploadedAt: new Date().toISOString(),
            };

            // Add to the documents array
            const updatedDocuments = [...(value || []), newDocument];
            onChange(updatedDocuments);

            toast.success("Document uploaded successfully");
        } catch (error) {
            console.error("Upload error:", error);
            toast.error(`Failed to upload document: ${error.message}`);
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

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);

        const file = e.dataTransfer.files?.[0];
        if (file) {
            handleFileSelect(file);
        }
    };

    const handleButtonClick = () => {
        fileInputRef.current?.click();
    };

    const handleRemove = (documentId) => {
        const updatedDocuments = value.filter((doc) => doc.id !== documentId);
        onChange(updatedDocuments);
        toast.success("Document removed");
    };

    const updateDescription = (documentId, newDescription) => {
        const updatedDocuments = value.map((doc) =>
            doc.id === documentId
                ? { ...doc, description: newDescription }
                : doc
        );
        onChange(updatedDocuments);
    };

    const openPreview = (document) => {
        window.open(document.url, "_blank");
    };

    const isImage = (fileType) => {
        return fileType && fileType.startsWith("image/");
    };

    const isPDF = (fileType) => {
        return fileType === "application/pdf" || fileType.includes("pdf");
    };

    return (
        <div className={`space-y-4 ${className}`}>
            <div>
                <Label className="text-sm font-medium text-gray-700">
                    {label}
                </Label>
                <p className="text-xs text-gray-500 mt-1">{description}</p>
            </div>

            {/* Upload Area */}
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
                    <input
                        ref={fileInputRef}
                        type="file"
                        onChange={handleFileInputChange}
                        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                        className="hidden"
                    />

                    <div className="text-center space-y-3">
                        <div className="flex justify-center">
                            <div
                                className={`w-12 h-12 rounded-full flex items-center justify-center ${
                                    isDragging ? "bg-blue-100" : "bg-gray-100"
                                }`}
                            >
                                <Plus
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
                                    ? "Drop your document here"
                                    : "Add Another Document"}
                            </p>
                            <p className="text-xs text-gray-500 mt-1">
                                Drag and drop or click to browse
                            </p>
                        </div>

                        <div className="text-xs text-gray-500">
                            <p>
                                Accepted formats: PDF, JPG, PNG, DOC, DOCX up to{" "}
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

            {/* Documents List */}
            {value && value.length > 0 && (
                <div className="space-y-3">
                    <Label className="text-sm font-medium text-gray-700">
                        Uploaded Documents ({value.length})
                    </Label>

                    {value.map((document, index) => (
                        <Card
                            key={document.id || index}
                            className="border border-gray-200 bg-white"
                        >
                            <CardContent className="p-4">
                                <div className="flex items-start gap-4">
                                    {/* File Preview */}
                                    <div className="flex-shrink-0">
                                        {isImage(document.fileType) ? (
                                            <div className="relative">
                                                <img
                                                    src={document.url}
                                                    alt="Document preview"
                                                    className="w-16 h-16 object-cover rounded-lg border-2 border-gray-200 shadow-sm"
                                                    onError={(e) => {
                                                        console.error(
                                                            "Image failed to load:",
                                                            document.url
                                                        );
                                                        e.target.style.display =
                                                            "none";
                                                    }}
                                                />
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="secondary"
                                                    onClick={() =>
                                                        openPreview(document)
                                                    }
                                                    className="absolute -top-2 -right-2 h-6 w-6 p-0 bg-white border border-gray-300 shadow-sm hover:shadow-md"
                                                >
                                                    <Eye className="h-3 w-3" />
                                                </Button>
                                            </div>
                                        ) : isPDF(document.fileType) ? (
                                            <div className="w-16 h-16 bg-red-50 border-2 border-red-200 rounded-lg flex items-center justify-center">
                                                <FileText className="h-8 w-8 text-red-600" />
                                            </div>
                                        ) : (
                                            <div className="w-16 h-16 bg-gray-50 border-2 border-gray-200 rounded-lg flex items-center justify-center">
                                                <FileText className="h-8 w-8 text-gray-400" />
                                            </div>
                                        )}
                                    </div>

                                    {/* Document Info and Description */}
                                    <div className="flex-1 min-w-0 space-y-3">
                                        <div>
                                            <p className="text-sm font-medium text-gray-900 truncate">
                                                {document.fileName}
                                            </p>
                                            <p className="text-xs text-gray-500 uppercase">
                                                {document.fileExtension} file
                                            </p>
                                        </div>

                                        {/* Description Input */}
                                        <div className="space-y-1">
                                            <Label className="text-xs text-gray-600">
                                                Description
                                            </Label>
                                            <Input
                                                type="text"
                                                placeholder="Enter document description..."
                                                value={
                                                    document.description || ""
                                                }
                                                onChange={(e) =>
                                                    updateDescription(
                                                        document.id,
                                                        e.target.value
                                                    )
                                                }
                                                className="h-8 text-sm"
                                            />
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="flex gap-2">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    openPreview(document)
                                                }
                                                className="h-7 px-2 text-xs"
                                            >
                                                <Eye className="h-3 w-3 mr-1" />
                                                View
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    handleRemove(document.id)
                                                }
                                                disabled={loading}
                                                className="h-7 px-2 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                                            >
                                                <X className="h-3 w-3 mr-1" />
                                                Remove
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
