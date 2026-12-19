import mongoose from "mongoose";

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "dispatched",
  "delivered",
  "failed",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "unpaid",
  "paid",
  "refund_pending",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface IOrder {
  batchId: mongoose.Types.ObjectId;
  cropId: mongoose.Types.ObjectId;
  cropName: string;
  batchTitle: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  address: string;
  quantityKg: number;
  unitPrice: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  tranId: string;
  operatorEmail: string;
  stripeSessionId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const orderSchema = new mongoose.Schema<IOrder>(
  {
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: true,
    },
    cropId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Crop",
      required: true,
    },
    cropName: { type: String, required: true, trim: true },
    batchTitle: { type: String, required: true, trim: true },
    buyerName: { type: String, required: true, trim: true },
    buyerEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    buyerPhone: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    quantityKg: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: "pending",
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "unpaid",
    },
    tranId: { type: String, required: true, unique: true, trim: true },
    operatorEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    stripeSessionId: { type: String, trim: true },
  },
  {
    timestamps: true,
    collection: "orders",
  }
);

export const Order =
  (mongoose.models.Order as mongoose.Model<IOrder>) ||
  mongoose.model<IOrder>("Order", orderSchema);
