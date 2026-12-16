import express from "express";
import {
  createWebsiteJob,
  exportWebsiteUsers,
  getWebsiteOverview,
  scheduleWebsiteDemo,
  viewApplicationResume,
  updateWebsiteJobStatus,
  updateWebsiteRecordStatus,
} from "../../../controllers/admin/website/websiteController.js";

const router = express.Router();
router.get("/", getWebsiteOverview);
router.get("/users/export", exportWebsiteUsers);
router.post("/demo-requests/:id/schedule", scheduleWebsiteDemo);
router.post("/jobs", createWebsiteJob);
router.patch("/jobs/:id/status", updateWebsiteJobStatus);
router.get("/applications/:id/resume", viewApplicationResume);
router.patch("/:type/:id/status", updateWebsiteRecordStatus);

export default router;
