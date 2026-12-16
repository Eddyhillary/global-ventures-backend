
import express from "express";

import {
  addToCart,
  getCart,
  updateCartQuantity,
  removeFromCart,
  addToWishlist,
  getWishlist,
  removeFromWishlist,
} from "../controllers/cartController.js";

import { verifyToken } from "../middleware/auth.js";

const router = express.Router();

// BUYER ACCESS ONLY
const requireBuyer = (req, res, next) => {
  if (req.user.account_type !== "buyer") {
    return res.status(403).json({
      success: false,
      message: "Only buyers can access this feature",
    });
  }

  next();
};

router.use(verifyToken, requireBuyer);

// CART
router.post("/cart", addToCart);
router.get("/cart", getCart);
router.patch("/cart/:id", updateCartQuantity);
router.delete("/cart/:id", removeFromCart);

// WISHLIST
router.post("/wishlist", addToWishlist);
router.get("/wishlist", getWishlist);
router.delete("/wishlist/:id", removeFromWishlist);

export default router;
