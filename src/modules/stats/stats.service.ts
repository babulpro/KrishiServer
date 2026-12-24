import { Batch } from "../batch/batch.model.js";
import { Crop } from "../crop/crop.model.js";
import { Order } from "../order/order.model.js";
import { Payment } from "../payment/payment.model.js";
import { User } from "../user/user.model.js";

export const getOperatorStats = async (operatorEmail: string) => {
  const owner = operatorEmail.trim().toLowerCase();
  const [batchStats, orderStats, paymentStats] = await Promise.all([
    Batch.aggregate([
      { $match: { operatorEmail: owner } },
      {
        $group: {
          _id: null,
          totalBatches: { $sum: 1 },
          openBatches: {
            $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] },
          },
          totalKgListed: { $sum: "$totalKg" },
          availableKg: { $sum: "$availableKg" },
        },
      },
    ]),
    Order.aggregate([
      { $match: { operatorEmail: owner } },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalKgSold: {
            $sum: {
              $cond: [
                { $eq: ["$paymentStatus", "paid"] },
                "$quantityKg",
                0,
              ],
            },
          },
          paidOrdersCount: {
            $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, 1, 0] },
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
        },
      },
    ]),
    Payment.aggregate([
      {
        $match: {
          operatorEmail: owner,
          status: "PAID",
          type: { $ne: "subscription" },
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$amount" },
          paidPaymentsCount: { $sum: 1 },
        },
      },
    ]),
  ]);

  const batches = batchStats[0] as
    | {
        totalBatches?: number;
        openBatches?: number;
        totalKgListed?: number;
        availableKg?: number;
      }
    | undefined;
  const orders = orderStats[0] as
    | {
        totalOrders?: number;
        totalKgSold?: number;
        paidOrdersCount?: number;
        unpaidOrdersCount?: number;
        unpaidRevenue?: number;
        refundPendingOrdersCount?: number;
      }
    | undefined;
  const payments = paymentStats[0] as
    | { totalRevenue?: number; paidPaymentsCount?: number }
    | undefined;

  return {
    totalBatches: batches?.totalBatches ?? 0,
    openBatches: batches?.openBatches ?? 0,
    totalKgListed: batches?.totalKgListed ?? 0,
    totalKgSold: orders?.totalKgSold ?? 0,
    availableKg: batches?.availableKg ?? 0,
    totalOrders: orders?.totalOrders ?? 0,
    paidOrdersCount: orders?.paidOrdersCount ?? 0,
    unpaidOrdersCount: orders?.unpaidOrdersCount ?? 0,
    unpaidRevenue: orders?.unpaidRevenue ?? 0,
    refundPendingOrdersCount: orders?.refundPendingOrdersCount ?? 0,
    totalRevenue: payments?.totalRevenue ?? 0,
    paidPaymentsCount: payments?.paidPaymentsCount ?? 0,
  };
};

export const getAdminStats = async () => {
  const [userStats, cropStats, batchStats, paymentStats, revenueByCrop, revenueByMonth] =
    await Promise.all([
      User.aggregate([
        {
          $group: {
            _id: null,
            totalUsers: { $sum: 1 },
            totalBuyers: {
              $sum: { $cond: [{ $eq: ["$role", "user"] }, 1, 0] },
            },
            totalOperators: {
              $sum: { $cond: [{ $eq: ["$role", "operator"] }, 1, 0] },
            },
            verifiedOperators: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$role", "operator"] },
                      { $eq: ["$isVerified", true] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            pendingOperators: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$role", "operator"] },
                      { $ne: ["$isVerified", true] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      Crop.aggregate([
        {
          $group: {
            _id: null,
            totalCrops: { $sum: 1 },
            activeCrops: { $sum: { $cond: ["$isActive", 1, 0] } },
          },
        },
      ]),
      Batch.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]),
      Payment.aggregate([
        { $match: { status: "PAID" } },
        {
          $group: {
            _id: null,
            totalPaidRevenue: { $sum: "$amount" },
            paidPaymentsCount: { $sum: 1 },
            orderRevenue: {
              $sum: {
                $cond: [{ $eq: ["$type", "subscription"] }, 0, "$amount"],
              },
            },
            orderPaymentsCount: {
              $sum: {
                $cond: [{ $eq: ["$type", "subscription"] }, 0, 1],
              },
            },
            subscriptionRevenue: {
              $sum: {
                $cond: [{ $eq: ["$type", "subscription"] }, "$amount", 0],
              },
            },
            subscriptionPaymentsCount: {
              $sum: {
                $cond: [{ $eq: ["$type", "subscription"] }, 1, 0],
              },
            },
          },
        },
      ]),
      Payment.aggregate([
        { $match: { status: "PAID" } },
        {
          $group: {
            _id: {
              $cond: [
                { $eq: ["$type", "subscription"] },
                "Operator Premium",
                "$cropName",
              ],
            },
            value: { $sum: "$amount" },
            payments: { $sum: 1 },
          },
        },
        { $sort: { value: -1 } },
        { $limit: 8 },
        { $project: { _id: 0, label: "$_id", value: 1, payments: 1 } },
      ]),
      Payment.aggregate([
        { $match: { status: "PAID" } },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m", date: "$createdAt" },
            },
            value: { $sum: "$amount" },
            payments: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, label: "$_id", value: 1, payments: 1 } },
      ]),
    ]);

  const users = userStats[0] as
    | {
        totalUsers?: number;
        totalBuyers?: number;
        totalOperators?: number;
        verifiedOperators?: number;
        pendingOperators?: number;
      }
    | undefined;
  const crops = cropStats[0] as
    | { totalCrops?: number; activeCrops?: number }
    | undefined;
  const payments = paymentStats[0] as
    | {
        totalPaidRevenue?: number;
        paidPaymentsCount?: number;
        orderRevenue?: number;
        orderPaymentsCount?: number;
        subscriptionRevenue?: number;
        subscriptionPaymentsCount?: number;
      }
    | undefined;

  const batchCounts = batchStats.reduce<Record<string, number>>(
    (counts, row: { _id: string; count: number }) => {
      counts[row._id] = row.count;
      return counts;
    },
    {},
  );

  return {
    users: {
      total: users?.totalUsers ?? 0,
      buyers: users?.totalBuyers ?? 0,
      operators: users?.totalOperators ?? 0,
      verifiedOperators: users?.verifiedOperators ?? 0,
      pendingOperators: users?.pendingOperators ?? 0,
    },
    crops: {
      total: crops?.totalCrops ?? 0,
      active: crops?.activeCrops ?? 0,
    },
    batches: {
      total: batchStats.reduce(
        (sum: number, row: { count: number }) => sum + row.count,
        0,
      ),
      open: batchCounts.open ?? 0,
      dispatched: batchCounts.dispatched ?? 0,
      delivered: batchCounts.delivered ?? 0,
      cancelled: batchCounts.cancelled ?? 0,
    },
    payments: {
      totalPaidRevenue: payments?.totalPaidRevenue ?? 0,
      paidPaymentsCount: payments?.paidPaymentsCount ?? 0,
      orderRevenue: payments?.orderRevenue ?? 0,
      orderPaymentsCount: payments?.orderPaymentsCount ?? 0,
      subscriptionRevenue: payments?.subscriptionRevenue ?? 0,
      subscriptionPaymentsCount: payments?.subscriptionPaymentsCount ?? 0,
    },
    chart: {
      revenueByCrop,
      revenueByMonth,
    },
  };
};
