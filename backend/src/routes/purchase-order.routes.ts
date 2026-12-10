import { Router } from "express";
import { Prisma } from "@prisma/client";

import prisma from "../config/prisma.js";
import { createPurchaseOrderSchema } from "../validators/purchase-order.validator.js";
import {
  requireAuth,
  requirePermission,
} from "../middleware/auth.middleware.js";

const router = Router();

router.post(
  "/",
  requireAuth,
  requirePermission("PO_CREATE"),
  async (req, res, next) => {
  try {
    const input = createPurchaseOrderSchema.parse(req.body);

    // Validate line-item calculations using integer minor units.
    const toMinorUnits = (value: number) => Math.round(value * 100);

    for (const item of input.lineItems) {
      const calculatedAmount = toMinorUnits(item.quantity * item.unitPrice);

      const submittedAmount = toMinorUnits(item.expectedAmount);

      if (Math.abs(calculatedAmount - submittedAmount) > 1) {
        res.status(400).json({
          success: false,
          message: `Expected amount does not match quantity × unit price for "${item.description}"`,
        });

        return;
      }
    }

    const calculatedSubtotalMinor = input.lineItems.reduce(
      (sum, item) => sum + toMinorUnits(item.expectedAmount),
      0,
    );

    const submittedTotalMinor = toMinorUnits(input.expectedTotal);

    if (submittedTotalMinor < calculatedSubtotalMinor) {
      res.status(400).json({
        success: false,
        message: "Expected total cannot be less than the line-item subtotal",
      });

      return;
    }

    const purchaseOrder = await prisma.purchaseOrder.create({
      data: {
        organizationId: req.organizationId!,
        poNumber: input.poNumber,
        supplierName: input.supplierName,
        supplierTaxId: input.supplierTaxId ?? null,
        buyerName: input.buyerName,
        currency: input.currency,
        orderDate: input.orderDate ? new Date(input.orderDate) : null,
        expectedTotal: new Prisma.Decimal(input.expectedTotal),

        lineItems: {
          create: input.lineItems.map((item) => ({
            description: item.description,
            quantity: new Prisma.Decimal(item.quantity),
            unitPrice: new Prisma.Decimal(item.unitPrice),
            expectedAmount: new Prisma.Decimal(item.expectedAmount),
          })),
        },
      },

      include: {
        lineItems: true,
      },
    });

    res.status(201).json({
      success: true,
      message: "Purchase order created successfully",
      data: purchaseOrder,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      res.status(409).json({
        success: false,
        message: "A purchase order with this PO number already exists",
      });

      return;
    }

    next(error);
  }
});

router.get(
  "/",
  requireAuth,
  requirePermission("PO_VIEW"),
  async (req, res, next) => {
  try {
    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where: {
        organizationId: req.organizationId!,
      },
      orderBy: {
        createdAt: "desc",
      },

      include: {
        lineItems: true,
        _count: {
          select: { matches: true },
        },
      },
    });

    res.status(200).json({
      success: true,
      data: purchaseOrders,
    });
  } catch (error) {
    next(error);
  }
});

router.delete(
  "/:id",
  requireAuth,
  requirePermission("PO_DELETE"),
  async (req, res, next) => {
  try {
    const existing = await prisma.purchaseOrder.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.organizationId!,
      },
      select: { id: true, poNumber: true },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: "Purchase order not found",
      });
      return;
    }

    await prisma.$transaction(async (tx) => {
      // Remove dependent PurchaseOrderMatch links first (schema uses onDelete: Restrict)
      await tx.purchaseOrderMatch.deleteMany({
        where: { purchaseOrderId: req.params.id },
      });

      await tx.purchaseOrder.delete({
        where: { id: req.params.id },
      });
    });

    res.status(200).json({
      success: true,
      message: `Purchase order ${existing.poNumber} deleted successfully`,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
