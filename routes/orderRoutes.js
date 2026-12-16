
import express from "express";

import {
  createOrder,
  getBuyerOrders,
  getSellerOrders,
  updateSellerOrderStatus,
} from "../controllers/orderController.js";

import { verifyToken } from "../middleware/auth.js";

const router = express.Router();

// ALL ORDER ROUTES REQUIRE LOGIN
router.use(verifyToken);

// BUYER ROUTES
router.post("/", (req, res, next) => {
  if (req.user.account_type !== "buyer") {
    return res.status(403).json({
      success: false,
      message: "Only buyers can place orders",
    });
  }

  next();
}, createOrder);

router.get("/buyer", (req, res, next) => {
  if (req.user.account_type !== "buyer") {
    return res.status(403).json({
      success: false,
      message: "Only buyers can view these orders",
    });
  }

  next();
}, getBuyerOrders);

// SELLER ROUTES
router.get("/seller", (req, res, next) => {
  if (req.user.account_type !== "seller") {
    return res.status(403).json({
      success: false,
      message: "Only sellers can view seller orders",
    });
  }

  next();
}, getSellerOrders);

router.patch("/:orderId/status", (req, res, next) => {
  if (req.user.account_type !== "seller") {
    return res.status(403).json({
      success: false,
      message: "Only sellers can update order status",
    });
  }

  next();
}, updateSellerOrderStatus);

export default router;
