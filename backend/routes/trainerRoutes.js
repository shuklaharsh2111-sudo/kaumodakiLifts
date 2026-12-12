
import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";

import {
  addTrainer,
  getTrainers,
  updateTrainer,
  updateTrainerStatus
} from "../controllers/trainerController.js";

const router = express.Router();

router.use(protect, authorize("gym_owner"));

router.get("/", getTrainers);
router.post("/", addTrainer);
router.patch("/:id", updateTrainer);
router.patch("/:id/status", updateTrainerStatus);

export default router;
