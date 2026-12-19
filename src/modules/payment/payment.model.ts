import mongoose from "mongoose";

export const PAYMENT_RECORD_STATUSES = [
  "INIT",
  "PAID",
  "FAILED",
  "CANCELLED",
  "REFUND_PENDING",
] as const;

export type PaymentRecordStatus = (typeof PAYMENT_RECORD_STATUSES)[number];

export interface IPayment {
  orderId: mongoose.Types.ObjectId;
  tranId: string;
  amount: number;
  currency: string;
  status: PaymentRecordStatus;
  stripeSessionId?: string;
  stripePaymentIntentId?: string;
  buyerEmail: string;
  operatorEmail: string;
  cropName: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const paymentSchema = new mongoose.Schema<IPayment>(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
    },
    tranId: { type: String, required: true, unique: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, trim: true, lowercase: true },
    status: {
      type: String,
      enum: PAYMENT_RECORD_STATUSES,
      default: "INIT",
    },
    stripeSessionId: { type: String, trim: true },
    stripePaymentIntentId: { type: String, trim: true },
    buyerEmail: { type: String, required: true, trim: true, lowercase: true },
    operatorEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    cropName: { type: String, required: true, trim: true },
  },
  {
    timestamps: true,
    collection: "payments",
  }
);

export const Payment =
  (mongoose.models.Payment as mongoose.Model<IPayment>) ||
  mongoose.model<IPayment>("Payment", paymentSchema);
