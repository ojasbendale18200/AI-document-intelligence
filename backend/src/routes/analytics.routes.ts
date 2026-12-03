import { Router } from "express";
import {
  getDocumentProcessingAnalyticsController,
  getOverviewAnalyticsController,
  getReviewAnalyticsController,
} from "../controllers/analytics.controller.js";
import { getFinancialAnalyticsController } from "../controllers/analytics.controller.js";
import { getTrendsAnalyticsController } from "../controllers/analytics.controller.js";

const router = Router();

router.get("/overview", getOverviewAnalyticsController);
router.get("/documents", getDocumentProcessingAnalyticsController);
router.get("/financial", getFinancialAnalyticsController);
router.get("/reviews", getReviewAnalyticsController);
router.get("/trends", getTrendsAnalyticsController);

export default router;
