import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { connectAuthDatabase } from "./config/betterAuth.js";

const startServer = async (): Promise<void> => {
  await Promise.all([connectDB(), connectAuthDatabase()]);

  app.listen(env.PORT, () => {
    console.log(`KrishiHaat server is running on port ${env.PORT}`);
  });
};

startServer().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
