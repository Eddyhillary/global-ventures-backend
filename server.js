
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import db from "./config/database.js";
import authRoutes from "./routes/authRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";

dotenv.config();

const app = express();

const allowedOrigins = [
  "https://global-ventures-frontend.vercel.app/",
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

// SERVE UPLOADED PRODUCT IMAGES
app.use("/uploads", express.static("uploads"));


// API ROUTES
app.use("/api/auth", authRoutes);

// ORDER ROUTES FIRST
app.use("/api/auth/orders", orderRoutes);

// PRODUCT ROUTES
app.use("/api/auth/products", productRoutes);

// CART ROUTES LAST
app.use("/api/auth", cartRoutes);

// HOME ROUTE
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "GLOBAL VENTURES API is running",
  });
});

// DATABASE HEALTH CHECK
app.get("/api/health", async (req, res) => {
  try {
    const [result] = await db.query("SELECT 1 AS database_connected");

    res.json({
      success: true,
      message: "Database connected successfully",
      database: process.env.DB_NAME,
      connection: result[0],
    });
  } catch (error) {
    console.error("Database error:", error.message);

    res.status(500).json({
      success: false,
      message: "Database connection failed",
      error: error.message,
    });
  }
});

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

// START SERVER
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`GLOBAL VENTURES API running on port ${PORT}`);
});
