import React from "react";
import { Button } from "../ui/button";

export function FileUpload({
    label,
    accept,
    onChange,
    required = false,
    className = "",
}) {
    const inputRef = React.useRef(null);

    const handleClick = () => {
        inputRef.current?.click();
    };

    const handleChange = (e) => {
        const file = e.target.files?.[0];
        if (file && onChange) {
            onChange(file);
        }
    };

    return (
        <div className={`w-full ${className}`}>
            <input
                type="file"
                ref={inputRef}
                className="hidden"
                accept={accept}
                onChange={handleChange}
                required={required}
            />
            <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={handleClick}
            >
                {label}
            </Button>
        </div>
    );
}

// Alias for backward compatibility
export { FileUpload as FileUploadButton };
