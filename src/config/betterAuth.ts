import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { MongoClient } from "mongodb";
import { env } from "./env.js";
import { sendPasswordResetEmail } from "../utils/email.js";

const RESET_TOKEN_TTL_SECONDS = 30 * 60;

if (!env.MONGODB_URI) {
  throw new Error("MONGODB_URI is missing in environment variables");
}

if (!env.BETTER_AUTH_SECRET) {
  throw new Error("BETTER_AUTH_SECRET is missing in environment variables");
}

if (!env.GOOGLE_CLIENT_ID) {
  throw new Error("GOOGLE_CLIENT_ID is missing in environment variables");
}

if (!env.GOOGLE_CLIENT_SECRET) {
  throw new Error("GOOGLE_CLIENT_SECRET is missing in environment variables");
}

export const authMongoClient = new MongoClient(env.MONGODB_URI);

const db = authMongoClient.db();

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL || `http://localhost:${env.PORT}`,
  trustedOrigins: env.CLIENT_URL.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
    
      advanced: {
      useSecureCookies: true,
      defaultCookieAttributes: {
        sameSite: "none",
        secure: true,
        httpOnly: true,
        path: "/",
      },
    },

  database: mongodbAdapter(db, {
    client: authMongoClient,
    transaction: false,
  }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    resetPasswordTokenExpiresIn: RESET_TOKEN_TTL_SECONDS,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl: url,
        expiresMinutes: Math.round(RESET_TOKEN_TTL_SECONDS / 60),
      });
    },
  },

  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
      // Google has already verified the email address, so it is safe to link
      // it to an existing password account with the same email.
      requireLocalEmailVerified: false,
    },
  },

  socialProviders: {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    },
  },

  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "user",
        input: true,
        transform: {
          input: (value) => (value === "operator" ? "operator" : "user"),
        },
      },
      phone: {
        type: "string",
        required: false,
      },
      district: {
        type: "string",
        required: false,
      },
      address: {
        type: "string",
        required: false,
      },
      farmName: {
        type: "string",
        required: false,
      },
      isVerified: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
    },
  },
});

let authDbConnection: Promise<void> | null = null;

export const connectAuthDatabase = async (): Promise<void> => {
  if (!authDbConnection) {
    authDbConnection = authMongoClient.connect().then(() => undefined);
  }

  await authDbConnection;
};
