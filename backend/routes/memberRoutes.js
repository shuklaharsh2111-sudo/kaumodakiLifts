
import express from "express";

import { protect, authorize } from "../middleware/authMiddleware.js";

import {
    addMember,
    getMembers,
    updateMember,
    renewMembership,
    importMembers,
    getMonthlyPayments
} from "../controllers/memberController.js";

const router = express.Router();

router.use(protect, authorize("gym_owner"));

router.get("/", getMembers);
router.get("/monthly-payments", getMonthlyPayments);

router.post("/", addMember);
router.post("/import", importMembers);

router.patch("/:id", updateMember);
router.patch("/:id/renew", renewMembership);

export default router;
