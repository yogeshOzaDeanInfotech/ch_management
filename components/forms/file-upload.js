import React from "react";
import { Button } from "../ui/button";
import { Upload, X } from "lucide-react";

export function FileUpload({
    onUpload,
    uploading = false,
    acceptedFiles = ['.pdf', '.jpg', '.jpeg', '.png', '.doc', '.docx'],
    maxFiles = 5,
    className = "",
}) {
    const inputRef = React.useRef(null);

    const handleClick = () => {
        inputRef.current?.click();
    };

    const handleChange = async (e) => {
        const files = Array.from(e.target.files || []);
        
        if (files.length > 0 && onUpload) {
            for (const file of files) {
                try {
                    await onUpload(file);
                } catch (error) {
                    console.error('File upload failed:', error);
                }
            }
        }
        
        // Reset input
        if (inputRef.current) {
            inputRef.current.value = '';
        }
    };

    const acceptString = acceptedFiles.join(',');

    return (
        <div className={`w-full ${className}`}>
            <input
                type="file"
                ref={inputRef}
                className="hidden"
                accept={acceptString}
                onChange={handleChange}
                multiple={maxFiles > 1}
            />
            <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={handleClick}
                disabled={uploading}
            >
                <Upload className="h-4 w-4 mr-2" />
                {uploading ? 'Uploading...' : `Upload Files (${acceptedFiles.join(', ')})`}
            </Button>
            <p className="text-xs text-gray-500 mt-1">
                Max {maxFiles} file{maxFiles > 1 ? 's' : ''} • {acceptedFiles.join(', ')}
            </p>
        </div>
    );
}

// Alias for backward compatibility
export { FileUpload as FileUploadButton };
