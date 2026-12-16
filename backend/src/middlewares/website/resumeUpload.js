import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import multer from "multer";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
export const resumeUploadDir = path.resolve(currentDir, "../../../uploads/resume");
fs.mkdirSync(resumeUploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, resumeUploadDir),
  filename: (_req, _file, callback) => callback(null, `${crypto.randomUUID()}.pdf`),
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    const valid = file.mimetype === "application/pdf" && /\.pdf$/i.test(file.originalname);
    callback(valid ? null : new Error("Only PDF resumes are accepted"), valid);
  },
}).single("resume");

const removeUploadedFile = (file) => {
  if (file?.path) fs.promises.unlink(file.path).catch(() => {});
};

export const acceptResumeUpload = (req, res, next) => {
  upload(req, res, (error) => {
    if (error) {
      removeUploadedFile(req.file);
      const message = error.code === "LIMIT_FILE_SIZE"
        ? "Resume PDF must be 5 MB or smaller"
        : error.message || "Resume upload failed";
      return res.status(422).json({ success: false, code: "INVALID_RESUME", message });
    }
    if (!req.file) {
      return res.status(422).json({ success: false, code: "RESUME_REQUIRED", message: "Choose a resume PDF" });
    }
    try {
      const descriptor = fs.openSync(req.file.path, "r");
      const header = Buffer.alloc(5);
      fs.readSync(descriptor, header, 0, 5, 0);
      fs.closeSync(descriptor);
      if (header.toString() !== "%PDF-") {
        removeUploadedFile(req.file);
        return res.status(422).json({ success: false, code: "INVALID_RESUME", message: "The selected file is not a valid PDF" });
      }
      next();
    } catch {
      removeUploadedFile(req.file);
      return res.status(422).json({ success: false, code: "INVALID_RESUME", message: "The resume PDF could not be read" });
    }
  });
};
