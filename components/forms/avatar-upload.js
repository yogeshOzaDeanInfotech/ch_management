import React, { useState, useRef } from "react";
import { Button } from "../ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Card, CardContent } from "../ui/card";
import { Upload, X, User, Camera } from "lucide-react";
import { toast } from "react-toastify";

export function AvatarUpload({
    value = "",
    onChange,
    label = "Profile Picture",
    description = "Upload a profile picture",
    accept = "image/*",
    maxSize = 5, // in MB
    loading = false,
    className = "",
}) {
    const [preview, setPreview] = useState(value);
    const [isDragging, setIsDragging] = useState(false);
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef(null);

    // Sync preview with value prop changes
    React.useEffect(() => {
        setPreview(value);
    }, [value]);

    const handleFileSelect = async (file) => {
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith("image/")) {
            toast.error("Please select an image file");
            return;
        }

        // Validate file size
        if (file.size > maxSize * 1024 * 1024) {
            toast.error(`File size must be less than ${maxSize}MB`);
            return;
        }

        // Create preview
        const reader = new FileReader();
        reader.onload = (e) => {
            setPreview(e.target.result);
        };
        reader.readAsDataURL(file);

        // Upload file
        try {
            setUploading(true);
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
            toast.success("Image uploaded successfully");
        } catch (error) {
            console.error("Upload error:", error);
            toast.error("Failed to upload image");
            setPreview(value); // Reset preview on error
        } finally {
            setUploading(false);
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
        onChange("");
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const handleButtonClick = () => {
        fileInputRef.current?.click();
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

            <div className="flex justify-center">
                {/* Avatar Preview */}
                <div className="flex-shrink-0 relative">
                    <Avatar className="w-24 h-24 border-4 border-white shadow-lg ring-2 ring-gray-100">
                        {preview ? (
                            <AvatarImage
                                src={preview}
                                alt="Profile preview"
                                className="object-cover"
                            />
                        ) : (
                            <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600">
                                <User className="w-10 h-10 text-white" />
                            </AvatarFallback>
                        )}
                    </Avatar>

                    {/* Upload/Camera Icon Overlay */}
                    <button
                        type="button"
                        onClick={handleButtonClick}
                        disabled={uploading || loading}
                        className="absolute -bottom-2 -right-2 w-8 h-8 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-full flex items-center justify-center shadow-lg transition-colors duration-200 border-2 border-white"
                        title={preview ? "Change photo" : "Upload photo"}
                    >
                        {uploading ? (
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                            <Camera className="w-4 h-4" />
                        )}
                    </button>
                </div>
            </div>

            {preview && (
                <div className="flex justify-center">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleRemove}
                        disabled={uploading || loading}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                        <X className="w-4 h-4 mr-1" />
                        Remove photo
                    </Button>
                </div>
            )}

            <input
                ref={fileInputRef}
                type="file"
                accept={accept}
                onChange={handleFileInputChange}
                className="hidden"
                disabled={uploading || loading}
            />
        </div>
    );
}
