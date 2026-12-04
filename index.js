import express from "express";
import "dotenv/config";
import { MongoClient } from "mongodb";
import cors from "cors";

const app = express();

app.use(cors());
app.use(express.json());

const port = process.env.PORT || 8000;

const client = new MongoClient(process.env.MONGODB_URI);

let eventsCollection;

// Database connection function
async function connectToMongoDB() {
  try {
    if (!eventsCollection) {
      await client.connect();

      console.log("You successfully connected to MongoDB!");

      const db = client.db("socialDevelopmentEvents");

      eventsCollection = db.collection("events");
    }

    return eventsCollection;
  } catch (err) {
    console.error("MongoDB Connection Error:", err);
    throw err;
  }
}

// Middleware: Ensure database is connected before every request
app.use(async (req, res, next) => {
  try {
    await connectToMongoDB();
    next();
  } catch (error) {
    res.status(500).json({
      error: "Database connection failed",
    });
  }
});

// Test route
app.get("/", (req, res) => {
  res.send("Social Development Events Server is Running!");
});

// ---------------- Vercel Deployment ----------------

// Local machine: app.listen()
// Vercel production: export app

if (process.env.NODE_ENV !== "production") {
  app.listen(port, () => {
    console.log(`Our server is running on port ${port}`);
  });
}

export default app;
