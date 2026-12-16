
import db from "../config/database.js";

// CREATE ORDER / CHECKOUT
export const createOrder = async (req, res) => {
  const buyerId = req.user.id;
  const { full_name, phone, delivery_address } = req.body;

  if (!full_name?.trim() || !phone?.trim() || !delivery_address?.trim()) {
    return res.status(400).json({
      success: false,
      message: "Full name, phone number and delivery address are required",
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // GET BUYER CART AND LOCK PRODUCTS WHILE CHECKING OUT
    const [cartItems] = await connection.query(
      `SELECT
          c.id AS cart_id,
          c.product_id,
          c.quantity,
          p.seller_id,
          p.product_name,
          p.product_image,
          p.price,
          p.stock_quantity
       FROM buyer_cart c
       INNER JOIN seller_products p ON p.id = c.product_id
       WHERE c.buyer_id = ?
       FOR UPDATE`,
      [buyerId]
    );

    if (cartItems.length === 0) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Your cart is empty",
      });
    }

    let totalAmount = 0;

    for (const item of cartItems) {
      if (Number(item.quantity) > Number(item.stock_quantity)) {
        throw new Error(
          `${item.product_name} does not have enough stock available`
        );
      }

      if (Number(item.stock_quantity) <= 0) {
        throw new Error(`${item.product_name} is out of stock`);
      }

      totalAmount += Number(item.price) * Number(item.quantity);
    }

    // GENERATE ORDER NUMBER
    const orderNumber =
      `GV-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    // CREATE MAIN ORDER
    const [orderResult] = await connection.query(
      `INSERT INTO orders (
        order_number,
        buyer_id,
        full_name,
        phone,
        delivery_address,
        total_amount,
        order_status
      ) VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
      [
        orderNumber,
        buyerId,
        full_name.trim(),
        phone.trim(),
        delivery_address.trim(),
        totalAmount,
      ]
    );

    const orderId = orderResult.insertId;

    // SAVE EACH PRODUCT AS AN ORDER ITEM
    for (const item of cartItems) {
      const quantity = Number(item.quantity);
      const price = Number(item.price);
      const subtotal = price * quantity;

      await connection.query(
        `INSERT INTO order_items (
          order_id,
          product_id,
          seller_id,
          product_name,
          product_image,
          unit_price,
          quantity,
          subtotal
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          item.product_id,
          item.seller_id,
          item.product_name,
          item.product_image,
          price,
          quantity,
          subtotal,
        ]
      );

      // REDUCE AVAILABLE PRODUCT STOCK
      await connection.query(
        `UPDATE seller_products
         SET stock_quantity = stock_quantity - ?
         WHERE id = ? AND stock_quantity >= ?`,
        [quantity, item.product_id, quantity]
      );
    }

    // EMPTY BUYER CART
    await connection.query(
      "DELETE FROM buyer_cart WHERE buyer_id = ?",
      [buyerId]
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: "Your order has been placed successfully",
      order: {
        id: orderId,
        order_number: orderNumber,
        total_amount: totalAmount,
        order_status: "pending",
      },
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Create order error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to place your order",
    });
  } finally {
    if (connection) connection.release();
  }
};

// GET BUYER ORDERS
export const getBuyerOrders = async (req, res) => {
  try {
    const [orders] = await db.query(
      `SELECT
          o.*,
          oi.id AS item_id,
          oi.product_id,
          oi.seller_id,
          oi.product_name,
          oi.product_image,
          oi.unit_price,
          oi.quantity,
          oi.subtotal
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE o.buyer_id = ?
       ORDER BY o.created_at DESC`,
      [req.user.id]
    );

    return res.json({
      success: true,
      orders,
    });
  } catch (error) {
    console.error("Get buyer orders error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch your orders",
    });
  }
};

// GET ORDERS CONTAINING THE LOGGED-IN SELLER'S PRODUCTS
export const getSellerOrders = async (req, res) => {
  try {
    const [orders] = await db.query(
      `SELECT
          o.id AS order_id,
          o.order_number,
          o.buyer_id,
          o.full_name,
          o.phone,
          o.delivery_address,
          o.order_status,
          o.created_at,
          oi.id AS item_id,
          oi.product_id,
          oi.product_name,
          oi.product_image,
          oi.unit_price,
          oi.quantity,
          oi.subtotal
       FROM order_items oi
       INNER JOIN orders o ON o.id = oi.order_id
       WHERE oi.seller_id = ?
       ORDER BY o.created_at DESC`,
      [req.user.id]
    );

    return res.json({
      success: true,
      orders,
    });
  } catch (error) {
    console.error("Get seller orders error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch seller orders",
    });
  }
};



export const updateSellerOrderStatus = async (req, res) => {
  try {
    const sellerId = req.user.id;
    const { orderId } = req.params;
    const { order_status } = req.body;

    const allowedStatuses = [
      "pending",
      "processing",
      "shipped",
      "delivered",
      "cancelled",
    ];

    if (!allowedStatuses.includes(order_status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status",
      });
    }

    // CONFIRM THIS ORDER CONTAINS THIS SELLER'S PRODUCT
    const [sellerItems] = await db.query(
      `SELECT id
       FROM order_items
       WHERE order_id = ? AND seller_id = ?
       LIMIT 1`,
      [orderId, sellerId]
    );

    if (sellerItems.length === 0) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to update this order",
      });
    }

    // UPDATE ORDER STATUS
    await db.query(
      `UPDATE orders
       SET order_status = ?
       WHERE id = ?`,
      [order_status, orderId]
    );

    return res.json({
      success: true,
      message: "Order status updated successfully",
      order_status,
    });
  } catch (error) {
    console.error("Update order status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update order status",
    });
  }
};
