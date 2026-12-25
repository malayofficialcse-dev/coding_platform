import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import Course from "./src/models/Course.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config({ path: path.resolve(__dirname, ".env"), override: true });

const uri = process.env.COURSE_MONGO_URI || process.env.MONGO_URI;
if (!uri) {
  throw new Error("COURSE_MONGO_URI or MONGO_URI must be set.");
}

// Assign realistic INR pricing based on topic/subtopic count (fallback tiered pricing)
function computePrice(course) {
  const topics = Array.isArray(course.topics) ? course.topics : [];
  const topicCount = topics.length;
  const subtopicCount = topics.reduce(
    (sum, t) => sum + (Array.isArray(t.subtopics) ? t.subtopics.length : 0),
    0
  );

  if (topicCount >= 8 || subtopicCount >= 25) return 1499;
  if (topicCount >= 5 || subtopicCount >= 15) return 999;
  if (topicCount >= 3 || subtopicCount >= 8) return 799;
  if (topicCount >= 2 || subtopicCount >= 4) return 499;
  return 299;
}

async function run() {
  await mongoose.connect(uri, {
    dbName: process.env.COURSE_DB_NAME || "course_db",
  });

  const courses = await Course.find({});
  console.log(`Found ${courses.length} course(s) in course_db.\n`);

  for (const course of courses) {
    const newPrice = computePrice(course);
    course.price = newPrice;
    course.currency = "INR";
    await course.save();
    console.log(
      `✓ ${course.title} (${(course.topics || []).length} topics) -> ₹${newPrice} INR`
    );
  }

  console.log(`\nUpdated ${courses.length} course(s) successfully!`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("Failed to set course prices:", err);
  process.exit(1);
});
