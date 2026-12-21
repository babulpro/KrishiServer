import { GoogleGenAI } from "@google/genai";
import { env } from "./env.js";
import AppError from "../utils/AppError.js";

let geminiClient: GoogleGenAI | null = null;

export const GEMINI_MODEL = env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

export const getGeminiClient = (): GoogleGenAI => {
  if (!env.GEMINI_API_KEY) {
    throw new AppError(500, "GEMINI_API_KEY is missing in environment variables");
  }

  if (!geminiClient) {
    geminiClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }

  return geminiClient;
};
