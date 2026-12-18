import { Response } from "express";

interface SendResponseOptions<T> {
  statusCode?: number;
  message?: string;
  data?: T;
}

const sendResponse = <T>(res: Response, options: SendResponseOptions<T>) => {
  const { statusCode = 200, message, data } = options;

  return res.status(statusCode).json({
    success: statusCode < 400,
    ...(message ? { message } : {}),
    ...(data !== undefined ? { data } : {}),
  });
};

export default sendResponse;
