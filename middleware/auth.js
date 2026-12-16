
import jwt from "jsonwebtoken";

// VERIFY LOGIN TOKEN
export const verifyToken = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Please login to continue",
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = decoded;

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired login session",
    });
  }
};

// CHECK THAT THE LOGGED-IN USER IS A SELLER
export const requireSeller = (req, res, next) => {
  if (req.user.account_type !== "seller") {
    return res.status(403).json({
      success: false,
      message: "Only sellers can manage products",
    });
  }

  next();
};
