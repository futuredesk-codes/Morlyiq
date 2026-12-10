import express from "express";
import {
  exportBillingInvoices,
  listBillingInvoices,
  syncBillingInvoices,
} from "../../../controllers/admin/billing/billingController.js";

const router = express.Router();

router.get("/", listBillingInvoices);
router.get("/export", exportBillingInvoices);
router.post("/sync", syncBillingInvoices);

export default router;
