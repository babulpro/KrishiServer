import crypto from "node:crypto";
import mongoose from "mongoose";
import AppError from "../../utils/AppError.js";
import { env } from "../../config/env.js";
import { Batch } from "../batch/batch.model.js";
import { User } from "../user/user.model.js";
import { Payment } from "../payment/payment.model.js";
import { createCheckoutSession } from "../payment/payment.service.js";
import { Order } from "./order.model.js";
import type { CreateOrderInput, ListMyOrdersQuery } from "./order.validation.js";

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
