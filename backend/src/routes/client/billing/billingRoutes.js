import express from "express";
import { getSubscription } from "../../../controllers/client/billing/billingController.js";
import { authorizeAccountRoles, protectClient } from "../../../middlewares/client/auth/clientAuth.js";

const router = express.Router();

router.use(protectClient, authorizeAccountRoles("Owner", "Manager", "Billing"));
router.get("/subscription", getSubscription);

export default router;
