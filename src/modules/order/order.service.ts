import crypto from "node:crypto";
import mongoose from "mongoose";
import AppError from "../../utils/AppError.js";
import { env } from "../../config/env.js";
import { Batch } from "../batch/batch.model.js";
import { User } from "../user/user.model.js";
import { Payment } from "../payment/payment.model.js";
import {
  createCheckoutSession,
  getCheckoutSessionForPayment,
} from "../payment/payment.service.js";
import { Order } from "./order.model.js";
import type {
  CreateOrderInput,
  ListMyOrdersQuery,
  ListOperatorOrdersQuery,
} from "./order.validation.js";

const generateTranId = (): string => {
  return `KH-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
};

export const createOrderAndInitiatePayment = async (
  buyerEmail: string,
  payload: CreateOrderInput
) => {
  if (!mongoose.isValidObjectId(payload.batchId)) {
    throw new AppError(400, "Invalid batch id");
  }

  const [batch, buyer] = await Promise.all([
    Batch.findById(payload.batchId),
    User.findOne({ email: buyerEmail }).select(
      "name email phone address district"
    ),
  ]);

  if (!batch) {
    throw new AppError(404, "Batch not found");
  }

  if (batch.status !== "open") {
    throw new AppError(400, "This batch is not open for orders");
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const harvestDay = new Date(batch.harvestDate);
  harvestDay.setHours(0, 0, 0, 0);
  if (harvestDay < today) {
    throw new AppError(400, "Harvest date has passed for this batch");
  }

  if (payload.quantityKg < batch.minOrderKg) {
    throw new AppError(
      400,
      `Minimum order quantity is ${batch.minOrderKg} kg`
    );
  }

  if (payload.quantityKg > batch.availableKg) {
    throw new AppError(400, "Requested quantity exceeds available stock");
  }

  if (!buyer) {
    throw new AppError(404, "Buyer profile not found");
  }

  const buyerPhone = payload.phone?.trim() || buyer.phone;
  const address = payload.address?.trim() || buyer.address;

  if (!buyerPhone) {
    throw new AppError(400, "Phone number is required to place an order");
  }

  if (!address) {
    throw new AppError(400, "Delivery address is required to place an order");
  }

  const totalAmount = payload.quantityKg * batch.pricePerKg;
  const tranId = generateTranId();

  const order = await Order.create({
    batchId: batch._id,
    cropId: batch.cropId,
    cropName: batch.cropName,
    batchTitle: batch.title,
    buyerName: buyer.name,
    buyerEmail: buyer.email,
    buyerPhone,
    address,
    quantityKg: payload.quantityKg,
    unitPrice: batch.pricePerKg,
    totalAmount,
    status: "pending",
    paymentStatus: "unpaid",
    tranId,
    operatorEmail: batch.operatorEmail,
  });

  try {
    const session = await createCheckoutSession({
      orderId: String(order._id),
      tranId: order.tranId,
      cropName: order.cropName,
      batchTitle: order.batchTitle,
      quantityKg: order.quantityKg,
      totalAmount: order.totalAmount,
      buyerEmail: order.buyerEmail,
    });

    order.stripeSessionId = session.sessionId;
    await order.save();

    await Payment.create({
      orderId: order._id,
      tranId: order.tranId,
      amount: order.totalAmount,
      currency: env.STRIPE_CURRENCY || "bdt",
      status: "INIT",
      stripeSessionId: session.sessionId,
      buyerEmail: order.buyerEmail,
      operatorEmail: order.operatorEmail,
      cropName: order.cropName,
    });

    return {
      order,
      checkoutUrl: session.url,
      sessionId: session.sessionId,
    };
  } catch (error) {
    order.status = "failed";
    order.paymentStatus = "unpaid";
    await order.save().catch(() => undefined);

    await Payment.create({
      orderId: order._id,
      tranId: order.tranId,
      amount: order.totalAmount,
      currency: env.STRIPE_CURRENCY || "bdt",
      status: "FAILED",
      buyerEmail: order.buyerEmail,
      operatorEmail: order.operatorEmail,
      cropName: order.cropName,
    }).catch(() => undefined);

    throw error;
  }
};

export const resumeOrderPayment = async (
  buyerEmail: string,
  orderId: string
) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError(400, "Invalid order id");
  }

  const order = await Order.findOne({ _id: orderId, buyerEmail });
  if (!order) {
    throw new AppError(404, "Order not found");
  }

  if (order.paymentStatus === "paid") {
    throw new AppError(409, "This order is already paid.");
  }

  if (order.paymentStatus === "refund_pending") {
    throw new AppError(
      400,
      "This order is being refunded and cannot be paid."
    );
  }

  if (order.status !== "pending" && order.status !== "failed") {
    throw new AppError(400, "This order can no longer be paid.");
  }

  const batch = await Batch.findById(order.batchId);
  if (!batch) {
    throw new AppError(404, "The batch for this order is no longer available.");
  }

  if (batch.status !== "open") {
    throw new AppError(400, "This batch is no longer open for pre-orders.");
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const harvestDay = new Date(batch.harvestDate);
  harvestDay.setHours(0, 0, 0, 0);
  if (harvestDay < today) {
    throw new AppError(400, "Harvest date has passed for this batch.");
  }

  if (batch.availableKg < order.quantityKg) {
    throw new AppError(
      400,
      "There is not enough stock left in this batch for this order."
    );
  }

  const session = await getCheckoutSessionForPayment({
    orderId: String(order._id),
    tranId: order.tranId,
    cropName: order.cropName,
    batchTitle: order.batchTitle,
    quantityKg: order.quantityKg,
    totalAmount: order.totalAmount,
    buyerEmail: order.buyerEmail,
    existingSessionId: order.stripeSessionId,
  });

  if (!session.reused) {
    order.stripeSessionId = session.sessionId;
    order.status = "pending";
    order.paymentStatus = "unpaid";
    await order.save();

    await Payment.findOneAndUpdate(
      { tranId: order.tranId },
      {
        $set: {
          orderId: order._id,
          amount: order.totalAmount,
          currency: env.STRIPE_CURRENCY || "bdt",
          status: "INIT",
          stripeSessionId: session.sessionId,
          buyerEmail: order.buyerEmail,
          operatorEmail: order.operatorEmail,
          cropName: order.cropName,
        },
        $unset: { stripePaymentIntentId: "" },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  return {
    order,
    checkoutUrl: session.url,
    sessionId: session.sessionId,
  };
};

export const listMyOrders = async (
  buyerEmail: string,
  query: ListMyOrdersQuery
) => {
  const filter: Record<string, unknown> = { buyerEmail };
  if (query.status) {
    filter.status = query.status;
  }

  return Order.find(filter).sort({ createdAt: -1 });
};

export const listOperatorOrders = async (
  operatorEmail: string,
  query: ListOperatorOrdersQuery
) => {
  const owner = operatorEmail.trim().toLowerCase();
  const filter: Record<string, unknown> = { operatorEmail: owner };
  if (query.paymentStatus) {
    filter.paymentStatus = query.paymentStatus;
  }

  const [orders, summaryAgg] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }),
    Order.aggregate([
      { $match: { operatorEmail: owner } },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          paidOrdersCount: {
            $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, 1, 0] },
          },
          paidRevenue: {
            $sum: {
              $cond: [
                { $eq: ["$paymentStatus", "paid"] },
                "$totalAmount",
                0,
              ],
            },
          },
          unpaidOrdersCount: {
            $sum: { $cond: [{ $eq: ["$paymentStatus", "unpaid"] }, 1, 0] },
          },
          unpaidRevenue: {
            $sum: {
              $cond: [
                { $eq: ["$paymentStatus", "unpaid"] },
                "$totalAmount",
                0,
              ],
            },
          },
          refundPendingOrdersCount: {
            $sum: {
              $cond: [{ $eq: ["$paymentStatus", "refund_pending"] }, 1, 0],
            },
          },
          refundPendingRevenue: {
            $sum: {
              $cond: [
                { $eq: ["$paymentStatus", "refund_pending"] },
                "$totalAmount",
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const summary = summaryAgg[0] as
    | {
        totalOrders?: number;
        paidOrdersCount?: number;
        paidRevenue?: number;
        unpaidOrdersCount?: number;
        unpaidRevenue?: number;
        refundPendingOrdersCount?: number;
        refundPendingRevenue?: number;
      }
    | undefined;

  return {
    orders,
    summary: {
      totalOrders: summary?.totalOrders ?? 0,
      paidOrdersCount: summary?.paidOrdersCount ?? 0,
      paidRevenue: summary?.paidRevenue ?? 0,
      unpaidOrdersCount: summary?.unpaidOrdersCount ?? 0,
      unpaidRevenue: summary?.unpaidRevenue ?? 0,
      refundPendingOrdersCount: summary?.refundPendingOrdersCount ?? 0,
      refundPendingRevenue: summary?.refundPendingRevenue ?? 0,
    },
  };
};
