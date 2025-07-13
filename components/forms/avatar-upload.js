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
    const fileInputRef = useRef(null);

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
            onChange(data.url);
            toast.success("Image uploaded successfully");
        } catch (error) {
            console.error("Upload error:", error);
            toast.error("Failed to upload image");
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

            <div className="flex items-start gap-6">
                {/* Avatar Preview */}
                <div className="flex-shrink-0">
                    <Avatar className="w-24 h-24 border-2 border-gray-200">
                        {preview ? (
                            <AvatarImage
                                src={preview}
                                alt="Profile preview"
                                className="object-cover"
                            />
                        ) : (
                            <AvatarFallback className="bg-gray-100">
                                <User className="w-10 h-10 text-gray-400" />
                            </AvatarFallback>
                        )}
                    </Avatar>

                    {preview && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={handleRemove}
                            className="mt-2 w-full text-red-600 hover:text-red-700 hover:bg-red-50"
                            disabled={loading}
                        >
                            <X className="w-4 h-4 mr-1" />
                            Remove
                        </Button>
                    )}
                </div>

                {/* Upload Area */}
                <div className="flex-1">
                    <Card
                        className={`border-2 border-dashed transition-all ${
                            isDragging
                                ? "border-blue-400 bg-blue-50"
                                : "border-gray-300 hover:border-gray-400"
                        }`}
                        onDrop={handleDrop}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                    >
                        <CardContent className="p-6">
                            <div className="text-center space-y-4">
                                <div className="flex justify-center">
                                    <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
                                        <Camera className="w-6 h-6 text-gray-400" />
                                    </div>
                                </div>

                                <div>
                                    <p className="text-sm font-medium text-gray-700">
                                        Drag and drop your image here, or
                                    </p>
                                    <Button
                                        type="button"
                                        variant="link"
                                        onClick={handleButtonClick}
                                        disabled={loading}
                                        className="p-0 h-auto font-medium text-blue-600 hover:text-blue-700"
                                    >
                                        browse to upload
                                    </Button>
                                </div>

                                <div className="text-xs text-gray-500">
                                    <p>PNG, JPG, GIF up to {maxSize}MB</p>
                                    <p>Recommended size: 400x400px</p>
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
            </div>
        </div>
    );
}
