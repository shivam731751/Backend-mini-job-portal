const User = require("../models/User");

async function adminMiddleware(req, res, next) {
  try {
    const user = await User.findById(req.userId).select("role");

    if (!user || user.role !== "admin") {
      return res.status(403).json({
        message: "Access denied. Admin permission required.",
      });
    }

    next();
  } catch (error) {
    return res.status(500).json({
      message: "Unable to verify admin permission",
    });
  }
}

module.exports = adminMiddleware;