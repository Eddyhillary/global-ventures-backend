
import "dotenv/config";
import express from "express";
import cors from "cors";

import db from "./config/database.js";
import authRoutes from "./routes/authRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";

const app = express();

// CORS CONFIGURATION
const allowedOrigins = [
  "https://global-ventures-frontend.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// HOME ROUTE
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "GLOBAL VENTURES API is running",
  });
});

// HEALTH CHECK
app.get("/api/health", async (req, res) => {
  try {
    const [result] = await db.query(
      "SELECT 1 AS database_connected"
    );

    res.json({
      success: true,
      message: "Database connected successfully",
      database: process.env.DB_NAME,
      connection: result[0],
    });
  } catch (error) {
    console.error("Database error:", error);

    res.status(500).json({
      success: false,
      message: "Database connection failed",
      error: error.message,
    });
  }
});

// API ROUTES
app.use("/api/auth/orders", orderRoutes);
app.use("/api/auth/products", productRoutes);
app.use("/api/auth", cartRoutes);
app.use("/api/auth", authRoutes);

// 404 ROUTE
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found",
  });
});

// GLOBAL ERROR HANDLER
app.use((error, req, res, next) => {
  console.error("Server error:", error);

  res.status(error.status || 500).json({
    success: false,
    message: error.message || "Internal server error",
  });
});

// LOCAL DEVELOPMENT ONLY
if (process.env.VERCEL !== "1") {
  const PORT = process.env.PORT || 5000;

  app.listen(PORT, () => {
    console.log(`GLOBAL VENTURES API running on port ${PORT}`);
  });
}

// IMPORTANT: EXPORT EXPRESS APP FOR VERCEL
export default app;
