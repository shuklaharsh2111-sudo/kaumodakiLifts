
import express from "express";

import { protect, authorize } from "../middleware/authMiddleware.js";

import {
    addMember,
    getMembers,
    updateMember,
    renewMembership,
    importMembers
} from "../controllers/memberController.js";

const router = express.Router();

router.use(protect, authorize("gym_owner"));

router.get("/", getMembers);
router.post("/", addMember);

// Excel-imported rows are sent as JSON after frontend parsing.
router.post("/import", importMembers);

router.patch("/:id", updateMember);
router.patch("/:id/renew", renewMembership);

export default router;
