import { put } from "@vercel/blob";
import formidable from "formidable";
import fs from "fs";

// Configure formidable
export const config = {
    api: {
        bodyParser: false,
    },
};

export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    try {
        const form = formidable({
            keepExtensions: true,
            maxFiles: 5,
            maxFileSize: 10 * 1024 * 1024, // 10MB limit
        });

        const [fields, files] = await form.parse(req);

        // Handle multiple files
        const fileArray = Object.values(files).flat();
        const uploadPromises = fileArray.map(async (fileObj) => {
            try {
                // Read the file buffer
                const fileBuffer = fs.readFileSync(fileObj.filepath);

                // Generate a unique filename
                const timestamp = Date.now();
                const randomString = Math.random().toString(36).substring(2);
                const extension =
                    fileObj.originalFilename?.split(".").pop() || "bin";
                const filename = `${timestamp}-${randomString}.${extension}`;

                // Upload to Vercel Blob
                const blob = await put(filename, fileBuffer, {
                    access: "public",
                    token: process.env.BLOB_READ_WRITE_TOKEN,
                });

                // Clean up temporary file
                fs.unlinkSync(fileObj.filepath);

                return blob.url;
            } catch (uploadError) {
                console.error("Individual file upload error:", uploadError);
                // Clean up temporary file on error
                try {
                    fs.unlinkSync(fileObj.filepath);
                } catch (cleanupError) {
                    console.error("Cleanup error:", cleanupError);
                }
                throw uploadError;
            }
        });

        const urls = await Promise.all(uploadPromises);

        console.log("Successfully uploaded files:", urls);
        res.json({
            urls,
            message: `${urls.length} file(s) uploaded successfully`,
        });
    } catch (error) {
        console.error("File upload error:", error);

        // Fallback to local storage if Vercel Blob fails
        if (
            error.message?.includes("BLOB_READ_WRITE_TOKEN") ||
            process.env.NODE_ENV === "development"
        ) {
            console.log("Falling back to local storage...");
            return handleLocalUpload(req, res);
        }

        res.status(500).json({
            error: "File upload failed",
            details: error.message,
        });
    }
}

// Fallback function for local development
async function handleLocalUpload(req, res) {
    try {
        const path = await import("path");

        // Ensure upload directory exists
        const uploadDir = path.join(process.cwd(), "public/uploads");
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }

        const form = formidable({
            uploadDir,
            keepExtensions: true,
            maxFiles: 5,
            maxFileSize: 10 * 1024 * 1024, // 10MB limit
        });

        const [fields, files] = await form.parse(req);
        const fileUrls = Object.values(files)
            .flat()
            .map((fileObj) => {
                const relativePath = path.relative(
                    process.cwd() + "/public",
                    fileObj.filepath
                );
                return "/" + relativePath.replace(/\\/g, "/");
            });

        res.json({
            urls: fileUrls,
            message: `${fileUrls.length} file(s) uploaded locally`,
        });
    } catch (localError) {
        console.error("Local upload error:", localError);
        res.status(500).json({ error: "Local upload failed" });
    }
}
