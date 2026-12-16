
import db from "../config/database.js";
import uploadToCloudinary from "../config/uploadToCloudinary.js";

// ==========================================
// ADD PRODUCT
// ==========================================

export const addProduct = async (req, res) => {
  try {
    const {
      product_name,
      category,
      brand,
      description,
      price,
      stock_quantity,
    } = req.body;

    if (
      !product_name?.trim() ||
      !category?.trim() ||
      !brand?.trim() ||
      !description?.trim() ||
      price === undefined ||
      stock_quantity === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all product fields",
      });
    }

    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        success: false,
        message: "Please upload a product image",
      });
    }

    if (
      !Number.isFinite(Number(price)) ||
      !Number.isInteger(Number(stock_quantity)) ||
      Number(price) < 0 ||
      Number(stock_quantity) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter valid price and stock quantity",
      });
    }

    const seller_id = req.user.id;

    // Upload image to Cloudinary
    const uploadedImage = await uploadToCloudinary(req.file.buffer);

    if (!uploadedImage?.secure_url) {
      throw new Error("Cloudinary did not return an image URL");
    }

    const imagePath = uploadedImage.secure_url;

    const [result] = await db.query(
      `INSERT INTO seller_products
      (
        seller_id,
        product_name,
        product_image,
        category,
        brand,
        description,
        price,
        stock_quantity
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        seller_id,
        product_name.trim(),
        imagePath,
        category.trim(),
        brand.trim(),
        description.trim(),
        Number(price),
        Number(stock_quantity),
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Product uploaded successfully",
      product: {
        id: result.insertId,
        seller_id,
        product_name,
        product_image: imagePath,
        category,
        brand,
        description,
        price: Number(price),
        stock_quantity: Number(stock_quantity),
      },
    });
  } catch (error) {
    console.error("Add product error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to upload product",
      error: error.message,
    });
  }
};

// ==========================================
// GET ALL PRODUCTS FOR BUYERS
// ==========================================

export const getAllProducts = async (req, res) => {
  try {
    const { category, brand, search } = req.query;

    let sql = `
      SELECT
        id,
        seller_id,
        product_name,
        product_image,
        category,
        brand,
        description,
        price,
        stock_quantity,
        created_at
      FROM seller_products
      WHERE stock_quantity > 0
    `;

    const values = [];

    if (category && category.trim()) {
      sql += `
        AND LOWER(TRIM(category)) = LOWER(TRIM(?))
      `;
      values.push(category.trim());
    }

    if (brand && brand.trim()) {
      sql += `
        AND LOWER(TRIM(brand)) = LOWER(TRIM(?))
      `;
      values.push(brand.trim());
    }

    if (search && search.trim()) {
      sql += `
        AND (
          product_name LIKE ?
          OR brand LIKE ?
          OR category LIKE ?
          OR description LIKE ?
        )
      `;

      const searchTerm = `%${search.trim()}%`;

      values.push(
        searchTerm,
        searchTerm,
        searchTerm,
        searchTerm
      );
    }

    sql += ` ORDER BY created_at DESC`;

    const [products] = await db.query(sql, values);

    return res.status(200).json({
      success: true,
      total: products.length,
      products,
    });
  } catch (error) {
    console.error("Get all products error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch products",
      error: error.message,
    });
  }
};

// ==========================================
// GET LOGGED-IN SELLER'S PRODUCTS
// ==========================================

export const getSellerProducts = async (req, res) => {
  try {
    const seller_id = req.user.id;

    const [products] = await db.query(
      `SELECT *
       FROM seller_products
       WHERE seller_id = ?
       ORDER BY created_at DESC`,
      [seller_id]
    );

    return res.status(200).json({
      success: true,
      total: products.length,
      products,
    });
  } catch (error) {
    console.error("Get seller products error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch your products",
      error: error.message,
    });
  }
};

// ==========================================
// UPDATE SELLER'S PRODUCT
// ==========================================

export const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const seller_id = req.user.id;

    const {
      product_name,
      category,
      brand,
      description,
      price,
      stock_quantity,
    } = req.body;

    const [existing] = await db.query(
      `SELECT *
       FROM seller_products
       WHERE id = ? AND seller_id = ?`,
      [id, seller_id]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    if (
      !product_name?.trim() ||
      !category?.trim() ||
      !brand?.trim() ||
      !description?.trim() ||
      price === undefined ||
      stock_quantity === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all product fields",
      });
    }

    if (
      !Number.isFinite(Number(price)) ||
      !Number.isInteger(Number(stock_quantity)) ||
      Number(price) < 0 ||
      Number(stock_quantity) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter valid price and stock quantity",
      });
    }

    // Keep the old image if no replacement is uploaded
    let imagePath = existing[0].product_image;

    // Upload replacement image to Cloudinary
    if (req.file) {
      const uploadedImage = await uploadToCloudinary(req.file.buffer);

      if (!uploadedImage?.secure_url) {
        throw new Error("Cloudinary did not return an image URL");
      }

      imagePath = uploadedImage.secure_url;
    }

    await db.query(
      `UPDATE seller_products
       SET
         product_name = ?,
         product_image = ?,
         category = ?,
         brand = ?,
         description = ?,
         price = ?,
         stock_quantity = ?
       WHERE id = ? AND seller_id = ?`,
      [
        product_name.trim(),
        imagePath,
        category.trim(),
        brand.trim(),
        description.trim(),
        Number(price),
        Number(stock_quantity),
        id,
        seller_id,
      ]
    );

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      product_image: imagePath,
    });
  } catch (error) {
    console.error("Update product error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update product",
      error: error.message,
    });
  }
};

// ==========================================
// DELETE SELLER'S PRODUCT
// ==========================================

export const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const seller_id = req.user.id;

    const [result] = await db.query(
      `DELETE FROM seller_products
       WHERE id = ? AND seller_id = ?`,
      [id, seller_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // Image is stored on Cloudinary, not the Vercel filesystem.
    // Database deletion does not delete the Cloudinary image.

    return res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.error("Delete product error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete product",
      error: error.message,
    });
  }
};

// ==========================================
// GET ALL PRODUCT CATEGORIES
// ==========================================

export const getProductCategories = async (req, res) => {
  try {
    const [categories] = await db.query(`
      SELECT
        MIN(TRIM(category)) AS category,
        COUNT(*) AS product_count
      FROM seller_products
      WHERE
        category IS NOT NULL
        AND TRIM(category) != ''
        AND stock_quantity > 0
      GROUP BY LOWER(TRIM(category))
      ORDER BY MIN(TRIM(category)) ASC
    `);

    return res.status(200).json({
      success: true,
      categories,
    });
  } catch (error) {
    console.error("Fetch categories error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch product categories",
      error: error.message,
    });
  }
};

// ==========================================
// GET ALL PRODUCT BRANDS
// ==========================================

export const getProductBrands = async (req, res) => {
  try {
    const [brands] = await db.query(`
      SELECT
        MIN(TRIM(brand)) AS brand,
        COUNT(*) AS product_count
      FROM seller_products
      WHERE
        brand IS NOT NULL
        AND TRIM(brand) != ''
        AND stock_quantity > 0
      GROUP BY LOWER(TRIM(brand))
      ORDER BY MIN(TRIM(brand)) ASC
    `);

    return res.status(200).json({
      success: true,
      brands,
    });
  } catch (error) {
    console.error("Fetch brands error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch product brands",
      error: error.message,
    });
  }
};

// ==========================================
// CREATE FLASH SALE
// ==========================================

export const createFlashSale = async (req, res) => {
  try {
    const seller_id = req.user.id;
    const { product_id, sale_price, start_date, end_date } = req.body;

    if (
      !product_id ||
      sale_price === undefined ||
      !start_date ||
      !end_date
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide product, sale price, start date and end date",
      });
    }

    const discountedPrice = Number(sale_price);
    const start = new Date(start_date);
    const end = new Date(end_date);

    if (!Number.isFinite(discountedPrice) || discountedPrice <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid sale price",
      });
    }

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      return res.status(400).json({
        success: false,
        message: "The end date must be later than the start date",
      });
    }

    const [products] = await db.query(
      `SELECT id, price, stock_quantity
       FROM seller_products
       WHERE id = ? AND seller_id = ?`,
      [product_id, seller_id]
    );

    if (products.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found in your account",
      });
    }

    const product = products[0];

    if (Number(product.stock_quantity) <= 0) {
      return res.status(400).json({
        success: false,
        message: "This product is out of stock",
      });
    }

    if (discountedPrice >= Number(product.price)) {
      return res.status(400).json({
        success: false,
        message: "Sale price must be lower than the normal product price",
      });
    }

    // Prevent overlapping active flash sales
    const [existingSales] = await db.query(
      `SELECT id
       FROM flash_sales
       WHERE product_id = ?
         AND seller_id = ?
         AND status = 'active'
         AND start_date < ?
         AND end_date > ?
       LIMIT 1`,
      [product_id, seller_id, end, start]
    );

    if (existingSales.length > 0) {
      return res.status(409).json({
        success: false,
        message: "This product already has an overlapping active flash sale",
      });
    }

    const [result] = await db.query(
      `INSERT INTO flash_sales
       (product_id, seller_id, sale_price, start_date, end_date, status)
       VALUES (?, ?, ?, ?, ?, 'active')`,
      [product_id, seller_id, discountedPrice, start, end]
    );

    return res.status(201).json({
      success: true,
      message: "Flash sale created successfully",
      flash_sale_id: result.insertId,
    });
  } catch (error) {
    console.error("Create flash sale error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create flash sale",
      error: error.message,
    });
  }
};

// ==========================================
// GET SELLER'S FLASH SALES
// ==========================================

export const getSellerFlashSales = async (req, res) => {
  try {
    const seller_id = req.user.id;

    const [flashSales] = await db.query(
      `SELECT
         fs.id,
         fs.product_id,
         fs.seller_id,
         fs.sale_price,
         fs.start_date,
         fs.end_date,
         fs.status,
         fs.created_at,
         p.product_name,
         p.product_image,
         p.price AS original_price,
         p.stock_quantity
       FROM flash_sales fs
       INNER JOIN seller_products p ON p.id = fs.product_id
       WHERE fs.seller_id = ?
       ORDER BY fs.created_at DESC`,
      [seller_id]
    );

    return res.status(200).json({
      success: true,
      total: flashSales.length,
      flashSales,
    });
  } catch (error) {
    console.error("Get seller flash sales error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch your flash sales",
      error: error.message,
    });
  }
};

// ==========================================
// UPDATE FLASH SALE STATUS
// ==========================================

export const updateFlashSaleStatus = async (req, res) => {
  try {
    const seller_id = req.user.id;
    const { id } = req.params;
    const { status } = req.body;

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be active or inactive",
      });
    }

    const [sales] = await db.query(
      `SELECT id
       FROM flash_sales
       WHERE id = ? AND seller_id = ?`,
      [id, seller_id]
    );

    if (sales.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Flash sale not found",
      });
    }

    await db.query(
      `UPDATE flash_sales
       SET status = ?
       WHERE id = ? AND seller_id = ?`,
      [status, id, seller_id]
    );

    return res.status(200).json({
      success: true,
      message: `Flash sale ${
        status === "active" ? "activated" : "deactivated"
      } successfully`,
    });
  } catch (error) {
    console.error("Update flash sale status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update flash sale status",
      error: error.message,
    });
  }
};

// ==========================================
// DELETE FLASH SALE
// ==========================================

export const deleteFlashSale = async (req, res) => {
  try {
    const seller_id = req.user.id;
    const { id } = req.params;

    const [result] = await db.query(
      `DELETE FROM flash_sales
       WHERE id = ? AND seller_id = ?`,
      [id, seller_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Flash sale not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Flash sale deleted successfully",
    });
  } catch (error) {
    console.error("Delete flash sale error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete flash sale",
      error: error.message,
    });
  }
};

// ==========================================
// GET ALL ACTIVE FLASH SALES FOR BUYERS
// ==========================================

export const getActiveFlashSales = async (req, res) => {
  try {
    const [flashSales] = await db.query(
      `SELECT
        fs.id,
        fs.product_id,
        fs.seller_id,
        fs.sale_price,
        fs.start_date,
        fs.end_date,
        fs.status,
        p.product_name,
        p.product_image,
        p.category,
        p.brand,
        p.description,
        p.price AS original_price,
        p.stock_quantity
      FROM flash_sales fs
      INNER JOIN seller_products p
        ON p.id = fs.product_id
      WHERE LOWER(fs.status) = 'active'
        AND p.stock_quantity > 0
        AND fs.start_date <= NOW()
        AND fs.end_date >= NOW()
      ORDER BY fs.created_at DESC`
    );

    return res.status(200).json({
      success: true,
      total: flashSales.length,
      flashSales,
    });
  } catch (error) {
    console.error("Get active flash sales error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch active flash sales",
      error: error.message,
    });
  }
};
