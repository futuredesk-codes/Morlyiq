import express from "express";
import {
  createWebsitePlanCheckout,
  listPublicPlans,
  listPublishedJobs,
  submitApplication,
  submitDemoRequest,
  validateWebsitePlanCoupon,
} from "../../controllers/website/contentController.js";
import { acceptResumeUpload } from "../../middlewares/website/resumeUpload.js";

const router = express.Router();
router.post("/demo-requests", submitDemoRequest);
router.get("/plans", listPublicPlans);
router.post("/plans/coupon", validateWebsitePlanCoupon);
router.post("/plans/checkout", createWebsitePlanCheckout);
router.get("/careers/jobs", listPublishedJobs);
router.post("/careers/applications", acceptResumeUpload, submitApplication);

export default router;
