const express = require("express");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Verify current admin from database, not only JWT role
async function requireAdmin(req, res, next) {
  try {
    const currentUser = await User.findById(req.userId).select("role");

    if (!currentUser || currentUser.role !== "admin") {
      return res.status(403).json({
        message: "Admin permission required",
      });
    }

    next();
  } catch (error) {
    return res.status(500).json({
      message: "Unable to verify admin permission",
    });
  }
}

// GET all registered users
router.get("/users", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const users = await User.find()
      .select("name email role createdAt")
      .sort({ createdAt: -1 });

    res.status(200).json({ users });
  } catch (error) {
    res.status(500).json({
      message: "Unable to fetch users",
    });
  }
});

// CHANGE USER ROLE
router.patch(
  "/users/:id/role",
  authMiddleware,
  requireAdmin,
  async (req, res) => {
    try {
      const { role } = req.body;

      if (!["user", "admin"].includes(role)) {
        return res.status(400).json({
          message: "Invalid role",
        });
      }

      const targetUser = await User.findById(req.params.id);

      if (!targetUser) {
        return res.status(404).json({
          message: "User not found",
        });
      }

      if (targetUser.role === role) {
        return res.status(400).json({
          message: `User is already ${role}`,
        });
      }

      // Do not allow the last admin to be demoted
      if (targetUser.role === "admin" && role === "user") {
        const adminCount = await User.countDocuments({ role: "admin" });

        if (adminCount <= 1) {
          return res.status(400).json({
            message: "At least one admin account must remain",
          });
        }
      }

      targetUser.role = role;
      await targetUser.save();

      return res.status(200).json({
        message: `User role changed to ${role}`,
        user: {
          id: targetUser._id,
          name: targetUser.name,
          email: targetUser.email,
          role: targetUser.role,
        },
      });
    } catch (error) {
      console.error("Role update error:", error);

      res.status(500).json({
        message: "Unable to update user role",
      });
    }
  }
);

module.exports = router;