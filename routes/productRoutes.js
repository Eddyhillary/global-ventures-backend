
import express from "express";

import {
  addProduct,
  getAllProducts,
  getSellerProducts,
  updateProduct,
  deleteProduct,
  getProductCategories,
  getProductBrands,
  createFlashSale,
  getSellerFlashSales,
  updateFlashSaleStatus,
  deleteFlashSale,
  getActiveFlashSales,
} from "../controllers/productController.js";

import {
  verifyToken,
  requireSeller,
} from "../middleware/auth.js";

import upload from "../middleware/upload.js";

const router = express.Router();

router.get("/categories", getProductCategories);

router.get("/brands", getProductBrands);


// GET /api/auth/products
router.get("/", getAllProducts);


// ==========================================
// FLASH SALES
// ==========================================

// CREATE FLASH SALE
router.post(
  "/flash-sales",
  verifyToken,
  requireSeller,
  createFlashSale
);

// GET SELLER'S FLASH SALES
router.get(
  "/flash-sales/my-sales",
  verifyToken,
  requireSeller,
  getSellerFlashSales
);

// GET ALL ACTIVE FLASH SALES FOR BUYERS
router.get("/flash-sales", getActiveFlashSales);



// ADD PRODUCT
router.post(
  "/",
  verifyToken,
  requireSeller,
  upload.single("product_image"),
  addProduct
);

// GET LOGGED-IN SELLER'S PRODUCTS
router.get(
  "/my-products",
  verifyToken,
  requireSeller,
  getSellerProducts
);

// UPDATE PRODUCT
router.put(
  "/:id",
  verifyToken,
  requireSeller,
  upload.single("product_image"),
  updateProduct
);

// DELETE PRODUCT
router.delete(
  "/:id",
  verifyToken,
  requireSeller,
  deleteProduct
);


// ACTIVATE OR DEACTIVATE FLASH SALE
router.patch(
  "/flash-sales/:id/status",
  verifyToken,
  requireSeller,
  updateFlashSaleStatus
);

// DELETE FLASH SALE
router.delete(
  "/flash-sales/:id",
  verifyToken,
  requireSeller,
  deleteFlashSale
);


export default router;
