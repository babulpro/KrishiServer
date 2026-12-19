import app from "../src/app.js";
import { connectAuthDatabase } from "../src/config/betterAuth.js";
import { connectDB } from "../src/config/db.js";

let ready: Promise<void> | null = null;

const ensureReady = async (): Promise<void> => {
  if (!ready) {
    ready = Promise.all([connectDB(), connectAuthDatabase()]).then(() => undefined);
  }

  await ready;
};

export default async function handler(req: unknown, res: unknown) {
  await ensureReady();
  return (app as unknown as (req: unknown, res: unknown) => unknown)(req, res);
}
