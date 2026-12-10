import { Request, Response, NextFunction } from "express";
import {
  getDocumentProcessingAnalytics,
  getFinancialAnalytics,
  getOverviewAnalytics,
  getReviewAnalytics,
  getTrendsAnalytics,
} from "../services/analytics.service.js";
import { analyticsDateFilterSchema } from "../validators/analytics.validator.js";

export async function getOverviewAnalyticsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    // 1. Validate query parameters
    const parsed = analyticsDateFilterSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid analytics filters.",
        errors: parsed.error.issues,
      });

      return;
    }

    // 2. Get validated filters
    const filters = parsed.data;

    // 3. Call analytics service
    const analytics = await getOverviewAnalytics(req.organizationId!, filters);

    // 4. Return response
    res.status(200).json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    next(error);
  }
}

export async function getDocumentProcessingAnalyticsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = analyticsDateFilterSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid analytics filters.",
        errors: parsed.error.issues,
      });

      return;
    }

    const analytics = await getDocumentProcessingAnalytics(
      req.organizationId!,
      parsed.data,
    );

    res.status(200).json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    next(error);
  }
}

export async function getFinancialAnalyticsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = analyticsDateFilterSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid analytics filters.",
        errors: parsed.error.issues,
      });

      return;
    }

    const analytics = await getFinancialAnalytics(
      req.organizationId!,
      parsed.data,
    );

    res.status(200).json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    next(error);
  }
}

export async function getTrendsAnalyticsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = analyticsDateFilterSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid analytics filters.",
        errors: parsed.error.issues,
      });

      return;
    }

    const analytics = await getTrendsAnalytics(
      req.organizationId!,
      parsed.data,
    );

    res.status(200).json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    next(error);
  }
}

export async function getReviewAnalyticsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = analyticsDateFilterSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid analytics filters.",
        errors: parsed.error.issues,
      });

      return;
    }

    const analytics = await getReviewAnalytics(
      req.organizationId!,
      parsed.data,
    );

    res.status(200).json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    next(error);
  }
}