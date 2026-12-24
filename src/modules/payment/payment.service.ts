import Stripe from "stripe";
import { env } from "../../config/env.js";
import { getStripeClient } from "../../config/stripe.js";
import AppError from "../../utils/AppError.js";
import { Batch } from "../batch/batch.model.js";
import { Order } from "../order/order.model.js";
import { Payment } from "./payment.model.js";
import type { ListPaymentsQuery } from "./payment.validation.js";
import {
  PREMIUM_SUBSCRIPTION_METADATA_TYPE,
  handleSubscriptionCheckoutCompleted,
  handleSubscriptionEvent,
  handleSubscriptionInvoicePaid,
} from "../subscription/subscription.service.js";

interface CreateCheckoutSessionInput {
  orderId: string;
  tranId: string;
  cropName: string;
  batchTitle: string;
  quantityKg: number;
  totalAmount: number;
  buyerEmail: string;
}

export const createCheckoutSession = async (
  input: CreateCheckoutSessionInput
) => {
  if (!env.STRIPE_SUCCESS_URL || !env.STRIPE_CANCEL_URL) {
    throw new AppError(
      500,
      "STRIPE_SUCCESS_URL or STRIPE_CANCEL_URL is missing in environment variables"
    );
  }

  const stripe = getStripeClient();
  const amountInMinorUnits = Math.round(input.totalAmount * 100);

  if (!Number.isFinite(amountInMinorUnits) || amountInMinorUnits <= 0) {
    throw new AppError(400, "Invalid payment amount");
  }

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    success_url: env.STRIPE_SUCCESS_URL,
    cancel_url: env.STRIPE_CANCEL_URL,
    customer_email: input.buyerEmail,
    client_reference_id: input.orderId,
    branding_settings: {
      display_name: env.STRIPE_CHECKOUT_DISPLAY_NAME,
    },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: env.STRIPE_CURRENCY || "bdt",
          unit_amount: amountInMinorUnits,
          product_data: {
            name: `${input.cropName} - ${input.batchTitle}`,
            description: `Harvest pre-order: ${input.quantityKg} kg`,
          },
        },
      },
    ],
    metadata: {
      orderId: input.orderId,
      tranId: input.tranId,
      cropName: input.cropName,
    },
  });

  if (!session.url) {
    throw new AppError(502, "Stripe did not return a checkout URL");
  }

  return {
    url: session.url,
    sessionId: session.id,
  };
};

function isMissingStripeResource(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const stripeError = error as {
    code?: string;
    statusCode?: number;
    raw?: { code?: string; statusCode?: number };
  };
  return (
    stripeError.code === "resource_missing" ||
    stripeError.raw?.code === "resource_missing" ||
    stripeError.statusCode === 404 ||
    stripeError.raw?.statusCode === 404
  );
}

export const getCheckoutSessionForPayment = async (
  input: CreateCheckoutSessionInput & { existingSessionId?: string }
) => {
  if (input.existingSessionId) {
    const stripe = getStripeClient();
    try {
      const existing = await stripe.checkout.sessions.retrieve(
        input.existingSessionId
      );
      if (existing.status === "open") {
        if (!existing.url) {
          throw new AppError(
            502,
            "Could not reopen secure payment for this order. Please try again."
          );
        }
        return {
          url: existing.url,
          sessionId: existing.id,
          reused: true as const,
        };
      }
      if (existing.status === "complete") {
        if (existing.payment_status === "paid") {
          throw new AppError(
            409,
            "This order is already paid. Please refresh your orders."
          );
        }
        throw new AppError(
          409,
          "Your payment is still being processed. Please refresh your orders in a moment."
        );
      }
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (!isMissingStripeResource(error)) throw error;
    }
  }

  const session = await createCheckoutSession(input);
  return { ...session, reused: false as const };
};

const getSessionPaymentIntentId = (
  session: Stripe.Checkout.Session
): string | undefined => {
  if (typeof session.payment_intent === "string") return session.payment_intent;
  if (session.payment_intent && typeof session.payment_intent === "object") {
    return session.payment_intent.id;
  }
  return undefined;
};

const upsertPaymentRecord = async (params: {
  orderId: unknown;
  tranId: string;
  amount: number;
  currency: string;
  status: "INIT" | "PAID" | "FAILED" | "CANCELLED" | "REFUND_PENDING";
  stripeSessionId?: string;
  stripePaymentIntentId?: string;
  buyerEmail: string;
  operatorEmail: string;
  cropName: string;
}) => {
  await Payment.findOneAndUpdate(
    { tranId: params.tranId },
    { $set: { type: "order", ...params } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
};

const handleCheckoutCompleted = async (session: Stripe.Checkout.Session) => {
  const tranId = session.metadata?.tranId;
  const orderId = session.metadata?.orderId || session.client_reference_id || "";

  if (!tranId) {
    return { handled: false, reason: "missing_tran_id" as const };
  }

  const order = await Order.findOne({ tranId });
  if (!order) {
    return { handled: false, reason: "order_not_found" as const };
  }

  if (order.stripeSessionId && order.stripeSessionId !== session.id) {
    return { handled: true, ignored: "stale_session" as const, tranId };
  }

  const paymentIntentId = getSessionPaymentIntentId(session);
  const expectedMinor = Math.round(order.totalAmount * 100);
  const amountMatches =
    typeof session.amount_total === "number"
      ? session.amount_total === expectedMinor
      : true;
  const currencyMatches = session.currency
    ? session.currency.toLowerCase() === (env.STRIPE_CURRENCY || "bdt").toLowerCase()
    : true;

  const existingPaid = await Payment.findOne({ tranId, status: "PAID" });
  if (existingPaid || (order.status === "confirmed" && order.paymentStatus === "paid")) {
    return { handled: true, idempotent: true as const, tranId };
  }

  if (!amountMatches || !currencyMatches) {
    await upsertPaymentRecord({
      orderId: order._id,
      tranId,
      amount: order.totalAmount,
      currency: env.STRIPE_CURRENCY || "bdt",
      status: "FAILED",
      stripeSessionId: session.id,
      stripePaymentIntentId: paymentIntentId,
      buyerEmail: order.buyerEmail,
      operatorEmail: order.operatorEmail,
      cropName: order.cropName,
    });
    await Order.updateOne(
      { _id: order._id, paymentStatus: { $ne: "paid" } },
      { $set: { status: "failed", paymentStatus: "unpaid", stripeSessionId: session.id } }
    );
    return { handled: true, rejected: "amount_or_currency_mismatch" as const, tranId };
  }

  // Claim the order first to make webhook idempotent against double stock decrement.
  const claimedOrder = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: { $ne: "paid" } },
    { $set: { status: "confirmed", paymentStatus: "paid", stripeSessionId: session.id } },
    { new: true }
  );

  if (!claimedOrder) {
    return { handled: true, idempotent: true as const, tranId };
  }

  const decrementedBatch = await Batch.findOneAndUpdate(
    {
      _id: claimedOrder.batchId,
      status: "open",
      availableKg: { $gte: claimedOrder.quantityKg },
    },
    { $inc: { availableKg: -claimedOrder.quantityKg } },
    { new: true }
  );

  if (!decrementedBatch) {
    await upsertPaymentRecord({
      orderId: claimedOrder._id,
      tranId,
      amount: claimedOrder.totalAmount,
      currency: env.STRIPE_CURRENCY || "bdt",
      status: "REFUND_PENDING",
      stripeSessionId: session.id,
      stripePaymentIntentId: paymentIntentId,
      buyerEmail: claimedOrder.buyerEmail,
      operatorEmail: claimedOrder.operatorEmail,
      cropName: claimedOrder.cropName,
    });
    await Order.updateOne(
      { _id: claimedOrder._id },
      { $set: { status: "cancelled", paymentStatus: "refund_pending", stripeSessionId: session.id } }
    );
    return { handled: true, oversold: true as const, tranId, orderId };
  }

  await upsertPaymentRecord({
    orderId: claimedOrder._id,
    tranId,
    amount: claimedOrder.totalAmount,
    currency: env.STRIPE_CURRENCY || "bdt",
    status: "PAID",
    stripeSessionId: session.id,
    stripePaymentIntentId: paymentIntentId,
    buyerEmail: claimedOrder.buyerEmail,
    operatorEmail: claimedOrder.operatorEmail,
    cropName: claimedOrder.cropName,
  });

  return { handled: true, confirmed: true as const, tranId, orderId };
};

const handleCheckoutNotCompleted = async (
  session: Stripe.Checkout.Session,
  status: "FAILED" | "CANCELLED"
) => {
  const tranId = session.metadata?.tranId;
  if (!tranId) return { handled: false, reason: "missing_tran_id" as const };

  const order = await Order.findOne({ tranId });
  if (!order) return { handled: false, reason: "order_not_found" as const };

  if (order.stripeSessionId && order.stripeSessionId !== session.id) {
    return { handled: true, ignored: "stale_session" as const, tranId };
  }

  if (
    order.paymentStatus === "paid" ||
    order.paymentStatus === "refund_pending" ||
    order.status === "confirmed"
  ) {
    return { handled: true, idempotent: true as const, tranId };
  }

  const paymentIntentId = getSessionPaymentIntentId(session);
  await upsertPaymentRecord({
    orderId: order._id,
    tranId,
    amount: order.totalAmount,
    currency: env.STRIPE_CURRENCY || "bdt",
    status,
    stripeSessionId: session.id,
    stripePaymentIntentId: paymentIntentId,
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
  });

  order.status = status === "CANCELLED" ? "cancelled" : "failed";
  order.paymentStatus = "unpaid";
  order.stripeSessionId = session.id;
  await order.save();

  return { handled: true, status, tranId };
};

export const handleStripeWebhook = async (
  rawBody: Buffer,
  signature: string
) => {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw new AppError(
      500,
      "STRIPE_WEBHOOK_SECRET is missing in environment variables"
    );
  }

  const stripe = getStripeClient();
  const event = stripe.webhooks.constructEvent(
    rawBody,
    signature,
    env.STRIPE_WEBHOOK_SECRET
  );

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;

    if (
      session.metadata?.type === PREMIUM_SUBSCRIPTION_METADATA_TYPE ||
      session.mode === "subscription"
    ) {
      return handleSubscriptionCheckoutCompleted(session);
    }

    if (session.payment_status === "paid") {
      return handleCheckoutCompleted(session);
    }
    return { handled: true, ignored: "checkout_not_paid" as const };
  }

  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    return handleSubscriptionEvent(
      event.data.object as Stripe.Subscription
    );
  }

  if (
    event.type === "invoice.paid" ||
    event.type === "invoice.payment_succeeded"
  ) {
    return handleSubscriptionInvoicePaid(event.data.object as Stripe.Invoice);
  }

  if (event.type === "checkout.session.expired") {
    return handleCheckoutNotCompleted(
      event.data.object as Stripe.Checkout.Session,
      "CANCELLED"
    );
  }

  if (event.type === "checkout.session.async_payment_failed") {
    return handleCheckoutNotCompleted(
      event.data.object as Stripe.Checkout.Session,
      "FAILED"
    );
  }

  return { handled: false, ignored: event.type };
};

export const listMyPayments = async (
  buyerEmail: string,
  query: ListPaymentsQuery
) => {
  const filter: Record<string, unknown> = {
    buyerEmail,
    type: { $ne: "subscription" },
  };
  if (query.status) filter.status = query.status;
  return Payment.find(filter).sort({ createdAt: -1 });
};

const isSubscriptionType = { $eq: ["$type", "subscription"] };

export const listAdminPayments = async (query: ListPaymentsQuery) => {
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;

  const [payments, totals] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }),
    Payment.aggregate([
      { $match: { status: "PAID" } },
      {
        $group: {
          _id: null,
          totalPaidRevenue: { $sum: "$amount" },
          paidPaymentsCount: { $sum: 1 },
          orderRevenue: {
            $sum: { $cond: [isSubscriptionType, 0, "$amount"] },
          },
          orderPaymentsCount: {
            $sum: { $cond: [isSubscriptionType, 0, 1] },
          },
          subscriptionRevenue: {
            $sum: { $cond: [isSubscriptionType, "$amount", 0] },
          },
          subscriptionPaymentsCount: {
            $sum: { $cond: [isSubscriptionType, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const summary = totals[0] as
    | {
        totalPaidRevenue?: number;
        paidPaymentsCount?: number;
        orderRevenue?: number;
        orderPaymentsCount?: number;
        subscriptionRevenue?: number;
        subscriptionPaymentsCount?: number;
      }
    | undefined;

  return {
    payments,
    summary: {
      totalPaidRevenue: summary?.totalPaidRevenue ?? 0,
      paidPaymentsCount: summary?.paidPaymentsCount ?? 0,
      orderRevenue: summary?.orderRevenue ?? 0,
      orderPaymentsCount: summary?.orderPaymentsCount ?? 0,
      subscriptionRevenue: summary?.subscriptionRevenue ?? 0,
      subscriptionPaymentsCount: summary?.subscriptionPaymentsCount ?? 0,
    },
  };
};
