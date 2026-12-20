import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { Crop, type CropCategory } from "../modules/crop/crop.model.js";
import { User } from "../modules/user/user.model.js";

const starterCrops: Array<{
  name: string;
  category: CropCategory;
  season?: string;
  description?: string;
}> = [
  {
    name: "Mango",
    category: "Fruit",
    season: "April - June",
    description: "Ripe mango harvest batches",
  },
  {
    name: "Tomato",
    category: "Vegetable",
    season: "Year round",
    description: "Fresh tomato harvest batches",
  },
  {
    name: "Boro Rice",
    category: "Rice & Grain",
    season: "May - July",
    description: "Boro paddy and rice batches",
  },
  {
    name: "Rohu Fish",
    category: "Fish",
    season: "Year round",
    description: "Farm-raised rohu fish batches",
  },
  {
    name: "Honey",
    category: "Honey & Dairy",
    season: "March - October",
    description: "Raw honey harvest batches",
  },
  {
    name: "Turmeric",
    category: "Spice",
    season: "December - February",
    description: "Fresh turmeric harvest batches",
  },
];

async function main() {
  await connectDB();

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEmail) {
    const admin = await User.findOneAndUpdate(
      { email: adminEmail },
      { $set: { role: "admin", isVerified: true } },
      { new: true },
    );
    if (!admin) {
      console.warn(
        `ADMIN_EMAIL=${adminEmail} was not found. Register that account from the frontend first.`,
      );
    } else {
      console.log(`Promoted ${admin.email} to a verified admin.`);
    }
  } else {
    console.log("ADMIN_EMAIL not set; skipped admin promotion.");
  }

  for (const crop of starterCrops) {
    await Crop.updateOne(
      { name: crop.name },
      { $setOnInsert: crop },
      { upsert: true },
    );
  }

  console.log(`Seeded ${starterCrops.length} starter crops.`);
}

main()
  .then(async () => {
    await mongoose.disconnect();
  })
  .catch(async (error) => {
    console.error("Seed failed:", error);
    await mongoose.disconnect();
    process.exitCode = 1;
  });
