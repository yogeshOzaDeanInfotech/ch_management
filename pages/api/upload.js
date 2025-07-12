import formidable from "formidable";
import { createRouter } from "next-connect";
import fs from "fs";
import path from "path";

const router = createRouter();

// Configure formidable
export const config = {
    api: {
        bodyParser: false,
    },
};

// Ensure upload directory exists
const uploadDir = path.join(process.cwd(), "public/uploads");
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

router.post(async (req, res) => {
    const form = formidable({
        uploadDir,
        keepExtensions: true,
        maxFiles: 5,
        maxFileSize: 5 * 1024 * 1024, // 5MB limit
    });

    try {
        const [fields, files] = await form.parse(req);
        const fileUrls = Object.values(files).map((file) => {
            const [fileObj] = file;
            const relativePath = path.relative(
                process.cwd() + "/public",
                fileObj.filepath
            );
            return "/" + relativePath.replace(/\\/g, "/");
        });

        res.json({ urls: fileUrls });
    } catch (error) {
        console.error("File upload error:", error);
        res.status(500).json({ error: "File upload failed" });
    }
});

export default router.handler();
