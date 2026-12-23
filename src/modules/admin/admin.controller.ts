import type { RequestHandler } from "express";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import {
  deleteUserCascade,
  listUsers,
  setOperatorVerification,
  updateUserRole,
} from "./admin.service.js";
import {
  listUsersQuerySchema,
  updateUserRoleSchema,
  verifyOperatorSchema,
} from "./admin.validation.js";

export const getUsers: RequestHandler = catchAsync(async (req, res) => {
  const query = listUsersQuerySchema.parse(req.query);
  const users = await listUsers(query.role);

  sendResponse(res, {
    message: "Users retrieved successfully",
    data: { users },
  });
});

export const verifyOperator: RequestHandler = catchAsync(async (req, res) => {
  const payload = verifyOperatorSchema.parse(req.body);
  const user = await setOperatorVerification(String(req.params.id), payload);

  sendResponse(res, {
    message: payload.isVerified
      ? "Operator verified successfully"
      : "Operator unverified successfully",
    data: { user },
  });
});

export const updateUserRoleHandler: RequestHandler = catchAsync(
  async (req, res) => {
    const payload = updateUserRoleSchema.parse(req.body);
    const user = await updateUserRole(
      req.user?.email ?? "",
      String(req.params.id),
      payload
    );

    sendResponse(res, {
      message: `User role updated to ${payload.role}`,
      data: { user },
    });
  }
);

export const deleteUserHandler: RequestHandler = catchAsync(async (req, res) => {
  const result = await deleteUserCascade(
    req.user?.email ?? "",
    String(req.params.id)
  );

  sendResponse(res, {
    message: "User and related activity deleted successfully",
    data: result,
  });
});
