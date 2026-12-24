import mongoose, { type HydratedDocument } from "mongoose";
import type Stripe from "stripe";
import { env } from "../../config/env.js";
import { getStripeClient } from "../../config/stripe.js";
import AppError from "../../utils/AppError.js";
import { Batch } from "../batch/batch.model.js";
import {
  User,
  type IUser,
  type SubscriptionPlan,
  type SubscriptionStatus,
} from "../user/user.model.js";
import type { CreateSubscriptionCheckoutInput } from "./subscription.validation.js";

export const FREE_ACTIVE_BATCH_LIMIT = 3;

export const INACTIVE_BATCH_STATUSES = ["delivered", "cancelled"] as const;

interface PlanConfig {
  label: string;
  amount: number;
  interval: "month" | "year";
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionPlan, PlanConfig> = {
  monthly: { label: "Monthly", amount: 299, interval: "month" },
  yearly: { label: "Yearly", amount: 2999, interval: "year" },
};

export const PREMIUM_SUBSCRIPTION_METADATA_TYPE = "operator_premium";

export const getCurrency = () => (env.STRIPE_CURRENCY || "bdt").toLowerCase();

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const emailPattern = (email: string): RegExp =>
  new RegExp(`^${escapeRegex(email.trim())}$`, "i");

export const isPremiumActive = (
  user?: Pick<
    IUser,
    "premiumPlan" | "premiumStatus" | "stripeSubscriptionId" | "premiumCurrentPeriodEnd"
  > | null
): boolean => {
  if (!user?.premiumPlan || !user.stripeSubscriptionId) return false;
  if (user.premiumStatus !== "active" && user.premiumStatus !== "trialing") {
    return false;
  }
  if (
    user.premiumCurrentPeriodEnd &&
    new Date(user.premiumCurrentPeriodEnd).getTime() <= Date.now()
  ) {
    return false;
  }
  return true;
};

export const countActiveBatches = async (operatorEmail: string): Promise<number> => {
  return Batch.countDocuments({
    operatorEmail: emailPattern(operatorEmail),
    status: { $nin: INACTIVE_BATCH_STATUSES },
  });
};

export const extractSubscriptionPeriodEnd = (
  subscription: Stripe.Subscription
): Date | undefined => {
  const raw = subscription as unknown as {
    current_period_end?: number;
    items?: { data?: Array<{ current_period_end?: number }> };
  };
  const timestamp =
    raw.current_period_end ?? raw.items?.data?.[0]?.current_period_end;

  return typeof timestamp === "number" ? new Date(timestamp * 1000) : undefined;
};

const extractSubscriptionPlan = (
  subscription: Stripe.Subscription,
  fallback?: SubscriptionPlan
): SubscriptionPlan => {
  const fromMetadata = subscription.metadata?.plan;
  if (fromMetadata === "monthly" || fromMetadata === "yearly") {
    return fromMetadata;
  }

  const interval = subscription.items?.data?.[0]?.price?.recurring?.interval;
  if (interval === "year") return "yearly";
  if (interval === "month") return "monthly";

  return fallback ?? "monthly";
};

const getStripeId = (
  value: string | { id: string } | null | undefined
): string | undefined => {
  if (!value) return undefined;
  return typeof value === "string" ? value : value.id;
};

export const applyStripeSubscription = async (
  subscription: Stripe.Subscription,
  userIdHint?: string
) => {
  const customerId = getStripeId(subscription.customer);
  const metadata = subscription.metadata ?? {};
  const metadataUserId =
    typeof metadata.userId === "string" ? metadata.userId : undefined;
  const metadataEmail =
    typeof metadata.email === "string" ? metadata.email : undefined;
  const plan = extractSubscriptionPlan(
    subscription,
    metadata.plan === "monthly" || metadata.plan === "yearly"
      ? metadata.plan
      : undefined
  );
  const periodEnd = extractSubscriptionPeriodEnd(subscription);

  const update: Record<string, unknown> = {
    stripeSubscriptionId: subscription.id,
    premiumPlan: plan,
    premiumStatus: subscription.status as SubscriptionStatus,
  };
  if (customerId) update.stripeCustomerId = customerId;
  if (periodEnd) update.premiumCurrentPeriodEnd = periodEnd;

  const candidateUserId = userIdHint ?? metadataUserId;
  let user = null;

  if (candidateUserId && mongoose.isValidObjectId(candidateUserId)) {
    user = await User.findByIdAndUpdate(
      candidateUserId,
      { $set: update },
      { new: true }
    );
  }

  if (!user && metadataEmail) {
    user = await User.findOneAndUpdate(
      { email: emailPattern(metadataEmail) },
      { $set: update },
      { new: true }
    );
  }

  if (!user) {
    const filters: Record<string, unknown>[] = [
      { stripeSubscriptionId: subscription.id },
    ];
    if (customerId) filters.push({ stripeCustomerId: customerId });

    user = await User.findOneAndUpdate(
      { $or: filters },
      { $set: update },
      { new: true }
    );
  }

  return user;
};

export const handleSubscriptionCheckoutCompleted = async (
  session: Stripe.Checkout.Session
) => {
  const metadata = session.metadata ?? {};
  const userId =
    (typeof metadata.userId === "string" ? metadata.userId : undefined) ||
    session.client_reference_id ||
    undefined;
  const email =
    (typeof metadata.email === "string" ? metadata.email : undefined) ||
    session.customer_details?.email ||
    undefined;
  const subscriptionId = getStripeId(session.subscription);
  const customerId = getStripeId(session.customer);

  let user = null;
  if (userId && mongoose.isValidObjectId(userId)) {
    user = await User.findById(userId);
  }
  if (!user && email) {
    user = await User.findOne({ email: emailPattern(email) });
  }
  if (!user && customerId) {
    user = await User.findOne({ stripeCustomerId: customerId });
  }

  if (!user) {
    return {
      handled: false,
      reason: "user_not_found" as const,
      sessionId: session.id,
    };
  }

  if (!subscriptionId) {
    return {
      handled: false,
      reason: "missing_subscription_id" as const,
      sessionId: session.id,
    };
  }

  const stripe = getStripeClient();
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  await applyStripeSubscription(subscription, String(user._id));

  return {
    handled: true,
    subscription: true as const,
    subscriptionId,
    userId: String(user._id),
    plan: extractSubscriptionPlan(subscription),
  };
};

export const handleSubscriptionEvent = async (
  subscription: Stripe.Subscription
) => {
  const user = await applyStripeSubscription(subscription);
  if (!user) {
    return {
      handled: false,
      reason: "user_not_found" as const,
      subscriptionId: subscription.id,
    };
  }

  return {
    handled: true,
    subscription: true as const,
    subscriptionId: subscription.id,
    userId: String(user._id),
    status: subscription.status,
  };
};

const syncUserSubscriptionWithStripe = async (
  user: HydratedDocument<IUser>
) => {
  if (!env.STRIPE_SECRET_KEY || !user.stripeSubscriptionId) return user;

  try {
    const stripe = getStripeClient();
    const subscription = await stripe.subscriptions.retrieve(
      user.stripeSubscriptionId
    );
    await applyStripeSubscription(subscription, String(user._id));
    return (await User.findById(user._id)) ?? user;
  } catch {
    // Keep the locally stored state if Stripe is unreachable.
    return user;
  }
};

const getClientBaseUrl = (): string => {
  const first = env.CLIENT_URL.split(",")[0]?.trim() || "http://localhost:3000";
  return first.replace(/\/+$/, "");
};

const buildPlansPayload = () => {
  const currency = getCurrency();
  return {
    monthly: { amount: SUBSCRIPTION_PLANS.monthly.amount, currency },
    yearly: { amount: SUBSCRIPTION_PLANS.yearly.amount, currency },
  };
};

export const getSubscriptionStatus = async (email: string) => {
  const existing = await User.findOne({ email: emailPattern(email) });
  if (!existing) {
    throw new AppError(404, "User not found");
  }

  const user = await syncUserSubscriptionWithStripe(existing);
  const premium = isPremiumActive(user);
  const [activeBatchCount] = await Promise.all([
    countActiveBatches(email),
  ]);
  const remaining = premium
    ? null
    : Math.max(0, FREE_ACTIVE_BATCH_LIMIT - activeBatchCount);

  return {
    isPremium: premium,
    plan: user.premiumPlan ?? null,
    status: user.premiumStatus ?? "inactive",
    currentPeriodEnd: user.premiumCurrentPeriodEnd ?? null,
    activeBatchCount,
    freeActiveBatchLimit: FREE_ACTIVE_BATCH_LIMIT,
    activeBatchRemaining: remaining,
    plans: buildPlansPayload(),
  };
};

export const createSubscriptionCheckout = async (
  email: string,
  payload: CreateSubscriptionCheckoutInput
) => {
  const user = await User.findOne({ email: emailPattern(email) });
  if (!user) {
    throw new AppError(404, "User not found");
  }

  if (isPremiumActive(user)) {
    throw new AppError(400, "You already have an active Premium subscription");
  }

  const plan = SUBSCRIPTION_PLANS[payload.plan];
  const stripe = getStripeClient();
  const baseUrl = getClientBaseUrl();
  const returnUrl = `${baseUrl}/dashboard/operator/premium`;

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    ...(user.stripeCustomerId
      ? { customer: user.stripeCustomerId }
      : { customer_email: user.email }),
    client_reference_id: String(user._id),
    branding_settings: {
      display_name: env.STRIPE_CHECKOUT_DISPLAY_NAME,
    },
    success_url: `${returnUrl}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${returnUrl}?checkout=cancelled`,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: getCurrency(),
          unit_amount: Math.round(plan.amount * 100),
          recurring: { interval: plan.interval },
          product_data: {
            name: `KrishiHaat Operator Premium (${plan.label})`,
            description: "Unlimited active harvest batches for verified operators",
          },
        },
      },
    ],
    metadata: {
      type: PREMIUM_SUBSCRIPTION_METADATA_TYPE,
      userId: String(user._id),
      email: user.email,
      plan: payload.plan,
    },
    subscription_data: {
      metadata: {
        type: PREMIUM_SUBSCRIPTION_METADATA_TYPE,
        userId: String(user._id),
        email: user.email,
        plan: payload.plan,
      },
    },
  });

  if (!session.url) {
    throw new AppError(502, "Stripe did not return a checkout URL");
  }

  return {
    url: session.url,
    sessionId: session.id,
    plan: payload.plan,
    amount: plan.amount,
    currency: getCurrency(),
  };
};
