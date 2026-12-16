
import db from "../config/database.js";

// ==========================================
// ADD PRODUCT TO CART
// ==========================================
export const addToCart = async (req, res) => {
  try {
    const buyer_id = req.user.id;
    const { product_id, quantity = 1 } = req.body;

    const qty = Number(quantity);

    if (!product_id || !Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid product and quantity",
      });
    }

    // Check whether product exists
    const [products] = await db.query(
      `SELECT id, stock_quantity
       FROM seller_products
       WHERE id = ?`,
      [product_id]
    );

    if (products.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // Check whether product is already in cart
    const [existing] = await db.query(
      `SELECT id
       FROM buyer_cart
       WHERE buyer_id = ? AND product_id = ?`,
      [buyer_id, product_id]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: "This product is already in your cart.",
        already_in_cart: true,
      });
    }

    // Check available stock
    if (qty > Number(products[0].stock_quantity)) {
      return res.status(400).json({
        success: false,
        message: "Requested quantity exceeds available stock",
      });
    }

    // Insert product into cart
    await db.query(
      `INSERT INTO buyer_cart
       (buyer_id, product_id, quantity)
       VALUES (?, ?, ?)`,
      [buyer_id, product_id, qty]
    );

    return res.status(201).json({
      success: true,
      message: "Product added to cart successfully",
    });

  } catch (error) {
    console.error("Add to cart error:", error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "This product is already in your cart.",
        already_in_cart: true,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to add product to cart",
    });
  }
};


// ==========================================
// GET BUYER CART
// ==========================================
export const getCart = async (req, res) => {
  try {
    const buyer_id = req.user.id;

    const [cart] = await db.query(
      `SELECT
        c.id AS cart_id,
        c.product_id,
        c.quantity,
        p.product_name,
        p.product_image,
        p.category,
        p.brand,
        p.price,
        p.stock_quantity,
        (p.price * c.quantity) AS subtotal
       FROM buyer_cart c
       INNER JOIN seller_products p
         ON p.id = c.product_id
       WHERE c.buyer_id = ?
       ORDER BY c.created_at DESC`,
      [buyer_id]
    );

    return res.status(200).json({
      success: true,
      total: cart.length,
      cart,
    });

  } catch (error) {
    console.error("Get cart error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch cart",
    });
  }
};


// ==========================================
// UPDATE CART QUANTITY
// ==========================================
export const updateCartQuantity = async (req, res) => {
  try {
    const buyer_id = req.user.id;
    const { id } = req.params;
    const { quantity } = req.body;

    const qty = Number(quantity);

    if (!Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be at least 1",
      });
    }

    const [items] = await db.query(
      `SELECT
        c.id,
        p.stock_quantity
       FROM buyer_cart c
       INNER JOIN seller_products p
         ON p.id = c.product_id
       WHERE c.id = ? AND c.buyer_id = ?`,
      [id, buyer_id]
    );

    if (items.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found",
      });
    }

    if (qty > Number(items[0].stock_quantity)) {
      return res.status(400).json({
        success: false,
        message: "Quantity exceeds available stock",
      });
    }

    await db.query(
      `UPDATE buyer_cart
       SET quantity = ?
       WHERE id = ? AND buyer_id = ?`,
      [qty, id, buyer_id]
    );

    return res.status(200).json({
      success: true,
      message: "Cart quantity updated successfully",
    });

  } catch (error) {
    console.error("Update cart error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update cart",
    });
  }
};


// ==========================================
// REMOVE PRODUCT FROM CART
// ==========================================
export const removeFromCart = async (req, res) => {
  try {
    const buyer_id = req.user.id;
    const { id } = req.params;

    const [result] = await db.query(
      `DELETE FROM buyer_cart
       WHERE id = ? AND buyer_id = ?`,
      [id, buyer_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Product removed from cart",
    });

  } catch (error) {
    console.error("Remove cart item error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to remove cart item",
    });
  }
};


// ==========================================
// ADD PRODUCT TO WISHLIST
// ==========================================
export const addToWishlist = async (req, res) => {
  try {
    const buyer_id = req.user.id;
    const { product_id } = req.body;

    if (!product_id) {
      return res.status(400).json({
        success: false,
        message: "Product ID is required",
      });
    }

    const [products] = await db.query(
      `SELECT id
       FROM seller_products
       WHERE id = ?`,
      [product_id]
    );

    if (products.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    await db.query(
      `INSERT IGNORE INTO buyer_wishlist
       (buyer_id, product_id)
       VALUES (?, ?)`,
      [buyer_id, product_id]
    );

    return res.status(200).json({
      success: true,
      message: "Product added to wishlist",
    });

  } catch (error) {
    console.error("Add wishlist error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to add product to wishlist",
    });
  }
};


// ==========================================
// GET BUYER WISHLIST
// ==========================================
export const getWishlist = async (req, res) => {
  try {
    const buyer_id = req.user.id;

    const [wishlist] = await db.query(
      `SELECT
        w.id AS wishlist_id,
        w.product_id,
        w.created_at,
        p.product_name,
        p.product_image,
        p.category,
        p.brand,
        p.price,
        p.stock_quantity
       FROM buyer_wishlist w
       INNER JOIN seller_products p
         ON p.id = w.product_id
       WHERE w.buyer_id = ?
       ORDER BY w.created_at DESC`,
      [buyer_id]
    );

    return res.status(200).json({
      success: true,
      total: wishlist.length,
      wishlist,
    });

  } catch (error) {
    console.error("Get wishlist error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch wishlist",
    });
  }
};


// ==========================================
// REMOVE PRODUCT FROM WISHLIST
// ==========================================
export const removeFromWishlist = async (req, res) => {
  try {
    const buyer_id = req.user.id;
    const { id } = req.params;

    const [result] = await db.query(
      `DELETE FROM buyer_wishlist
       WHERE id = ? AND buyer_id = ?`,
      [id, buyer_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Wishlist item not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Product removed from wishlist",
    });

  } catch (error) {
    console.error("Remove wishlist item error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to remove wishlist item",
    });
  }
};
