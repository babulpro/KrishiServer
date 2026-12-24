import mongoose from "mongoose";
import AppError from "../../utils/AppError.js";
import { Crop } from "../crop/crop.model.js";
import { Order } from "../order/order.model.js";
import {
  FREE_ACTIVE_BATCH_LIMIT,
  countActiveBatches,
  isPremiumActive,
} from "../subscription/subscription.service.js";
import { User } from "../user/user.model.js";
import { Batch } from "./batch.model.js";
import type {
  AdminListBatchesQuery,
  CreateBatchInput,
  ListBatchesQuery,
  UpdateBatchInput,
  UpdateBatchStatusInput,
} from "./batch.validation.js";

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getOwnedBatch = async (id: string, operatorEmail: string) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, "Invalid batch id");
  }

  const batch = await Batch.findById(id);
  if (!batch) {
    throw new AppError(404, "Batch not found");
  }

  if (batch.operatorEmail !== operatorEmail) {
    throw new AppError(403, "Forbidden: you do not own this batch");
  }

  return batch;
};

export const createBatch = async (
  operatorEmail: string,
  payload: CreateBatchInput
) => {
  if (!mongoose.isValidObjectId(payload.cropId)) {
    throw new AppError(400, "Invalid crop id");
  }

  const [crop, operator] = await Promise.all([
    Crop.findById(payload.cropId),
    User.findOne({ email: operatorEmail }).select(
      "name email farmName role isVerified premiumPlan premiumStatus stripeSubscriptionId premiumCurrentPeriodEnd"
    ),
  ]);

  if (!crop) {
    throw new AppError(404, "Crop not found");
  }

  if (!crop.isActive) {
    throw new AppError(400, "Cannot create batch from an inactive crop");
  }

  if (!operator) {
    throw new AppError(404, "Operator not found");
  }

  if (!isPremiumActive(operator)) {
    const activeBatchCount = await countActiveBatches(operatorEmail);
    if (activeBatchCount >= FREE_ACTIVE_BATCH_LIMIT) {
      throw new AppError(
        403,
        `Free plan allows up to ${FREE_ACTIVE_BATCH_LIMIT} active batches. Upgrade to Premium for unlimited batches.`
      );
    }
  }

  return Batch.create({
    cropId: crop._id,
    cropName: crop.name,
    category: crop.category,
    title: payload.title,
    image: payload.image,
    pricePerKg: payload.pricePerKg,
    minOrderKg: payload.minOrderKg,
    totalKg: payload.totalKg,
    availableKg: payload.totalKg,
    harvestDate: payload.harvestDate,
    deliveryWindow: payload.deliveryWindow,
    location: payload.location,
    operatorName: operator.name,
    operatorEmail: operator.email,
    farmName: operator.farmName,
    status: "open",
  });
};

export const listPublicBatches = async (query: ListBatchesQuery) => {
  const page = query.page ?? 1;
  const limit = query.limit ?? 9;
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = { status: "open" };

  if (query.category) {
    filter.category = query.category;
  }

  if (query.cropId) {
    filter.cropId = new mongoose.Types.ObjectId(query.cropId);
  }

  if (query.district) {
    filter["location.district"] = new RegExp(`^${escapeRegex(query.district)}$`, "i");
  }

  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ title: rx }, { cropName: rx }];
  }

  const sort: Record<string, 1 | -1> =
    query.sort === "price-asc"
      ? { pricePerKg: 1, createdAt: -1 }
      : query.sort === "price-desc"
        ? { pricePerKg: -1, createdAt: -1 }
        : query.sort === "harvest-soonest"
          ? { harvestDate: 1, createdAt: -1 }
          : { createdAt: -1 };

  const [batches, total] = await Promise.all([
    Batch.find(filter).sort(sort).skip(skip).limit(limit),
    Batch.countDocuments(filter),
  ]);

  return {
    batches,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
};

export const getBatchById = async (id: string) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, "Invalid batch id");
  }

  const batch = await Batch.findById(id);

  if (!batch) {
    throw new AppError(404, "Batch not found");
  }

  return batch;
};

export const listMyBatches = async (operatorEmail: string) => {
  return Batch.find({ operatorEmail }).sort({ createdAt: -1 });
};

export const listAdminBatches = async (query: AdminListBatchesQuery) => {
  const filter = query.status ? { status: query.status } : {};
  return Batch.find(filter).sort({ createdAt: -1 });
};

export const updateMyBatch = async (
  id: string,
  operatorEmail: string,
  payload: UpdateBatchInput
) => {
  const batch = await getOwnedBatch(id, operatorEmail);

  if (batch.status !== "open") {
    throw new AppError(400, "Only open batches can be edited");
  }

  const soldKg = batch.totalKg - batch.availableKg;
  const nextTotalKg = payload.totalKg ?? batch.totalKg;
  const nextMinOrderKg = payload.minOrderKg ?? batch.minOrderKg;

  if (nextTotalKg < soldKg) {
    throw new AppError(400, `totalKg cannot be less than already sold quantity (${soldKg} kg)`);
  }

  if (nextMinOrderKg > nextTotalKg) {
    throw new AppError(400, "minOrderKg cannot be greater than totalKg");
  }

  if (payload.title !== undefined) batch.title = payload.title;
  if (payload.image !== undefined) batch.image = payload.image;
  if (payload.pricePerKg !== undefined) batch.pricePerKg = payload.pricePerKg;
  if (payload.minOrderKg !== undefined) batch.minOrderKg = payload.minOrderKg;
  if (payload.harvestDate !== undefined) batch.harvestDate = payload.harvestDate;
  if (payload.deliveryWindow !== undefined) batch.deliveryWindow = payload.deliveryWindow;
  if (payload.location?.district !== undefined) batch.location.district = payload.location.district;
  if (payload.location?.address !== undefined) batch.location.address = payload.location.address;

  if (payload.totalKg !== undefined) {
    batch.totalKg = nextTotalKg;
    batch.availableKg = nextTotalKg - soldKg;
  }

  await batch.save();
  return batch;
};

export const deleteMyBatch = async (id: string, operatorEmail: string) => {
  const batch = await getOwnedBatch(id, operatorEmail);

  const existingOrder = await Order.exists({ batchId: batch._id });
  if (existingOrder) {
    throw new AppError(
      400,
      "Cannot delete batch with existing orders. Cancel the batch instead."
    );
  }

  await batch.deleteOne();
  return batch;
};

export const updateMyBatchStatus = async (
  id: string,
  operatorEmail: string,
  payload: UpdateBatchStatusInput
) => {
  const batch = await getOwnedBatch(id, operatorEmail);
  const nextStatus = payload.status;

  if (batch.status === "delivered" || batch.status === "cancelled") {
    throw new AppError(400, `Batch is already ${batch.status} and cannot be changed`);
  }

  if (batch.status === "open" && nextStatus === "dispatched") {
    batch.status = "dispatched";
    await batch.save();
    await Order.updateMany(
      { batchId: batch._id, status: "confirmed" },
      { $set: { status: "dispatched" } }
    );
    return batch;
  }

  if (batch.status === "open" && nextStatus === "cancelled") {
    batch.status = "cancelled";
    await batch.save();
    await Order.updateMany(
      { batchId: batch._id, status: "confirmed" },
      { $set: { status: "cancelled", paymentStatus: "refund_pending" } }
    );
    return batch;
  }

  if (batch.status === "dispatched" && nextStatus === "delivered") {
    batch.status = "delivered";
    await batch.save();
    await Order.updateMany(
      { batchId: batch._id, status: "dispatched" },
      { $set: { status: "delivered" } }
    );
    return batch;
  }

  throw new AppError(400, `Invalid status transition: ${batch.status} -> ${nextStatus}`);
};

export const getMyBatchOrders = async (id: string, operatorEmail: string) => {
  const batch = await getOwnedBatch(id, operatorEmail);

  const [orders, summaryAgg] = await Promise.all([
    Order.find({ batchId: batch._id }).sort({ createdAt: -1 }),
    Order.aggregate([
      { $match: { batchId: batch._id } },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          paidRevenue: {
            $sum: {
              $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$totalAmount", 0],
            },
          },
        },
      },
    ]),
  ]);

  const statusCounts: Record<string, number> = {};
  let paidRevenue = 0;
  for (const row of summaryAgg as Array<{ _id: string; count: number; paidRevenue: number }>) {
    statusCounts[row._id] = row.count;
    paidRevenue += row.paidRevenue || 0;
  }

  const totalKgSold = Math.max(0, batch.totalKg - batch.availableKg);

  return {
    batch,
    orders,
    summary: {
      totalOrders: orders.length,
      totalKgSold,
      kgLeft: batch.availableKg,
      paidRevenue,
      orderStatusCounts: statusCounts,
    },
  };
};
