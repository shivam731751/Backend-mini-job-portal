
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const nodemailer = require("nodemailer");

const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// EMAIL CONFIGURATION
const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS?.replace(/\s/g, ""),
  },
});

function createToken() {
  return crypto.randomBytes(32).toString("hex");
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// REGISTER
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email and password are required",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
    });

    return res.status(201).json({
      message: "Registration successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Registration error:", error);
    return res.status(500).json({
      message: "Server error during registration",
    });
  }
});

// LOGIN
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      {
        userId: user._id.toString(),
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({
      message: "Server error during login",
    });
  }
});

// FORGOT PASSWORD
router.post("/forgot-password", async (req, res) => {
  let user;

  try {
    const email = req.body.email?.trim().toLowerCase();

    if (!email) {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    user = await User.findOne({ email });

    const responseMessage =
      "If an account exists, a password reset link has been sent.";

    if (!user) {
      return res.status(200).json({ message: responseMessage });
    }

    const resetToken = createToken();

    user.resetPasswordTokenHash = hashToken(resetToken);
    user.resetPasswordExpires = Date.now() + 15 * 60 * 1000;

    await user.save();

    const resetUrl =
      `${process.env.CLIENT_URL}/reset-password/${resetToken}`;

    await transporter.sendMail({
      from: `"Mini Job Portal" <${process.env.EMAIL_USER}>`,
      to: user.email,
      subject: "Reset your Mini Job Portal password",
      html: `
        <h2>Password Reset</h2>
        <p>You requested a password reset.</p>
        <p>Click below to create a new password:</p>
        <a href="${resetUrl}">Reset Password</a>
        <p>This link expires in 15 minutes.</p>
        <p>If you did not request this, ignore this email.</p>
      `,
    });

    console.log("Password reset email sent:", user.email);

    return res.status(200).json({ message: responseMessage });
  } catch (error) {
    console.error("FORGOT PASSWORD ERROR:", error);

    // Clear token if email sending fails
    if (user) {
      user.resetPasswordTokenHash = null;
      user.resetPasswordExpires = null;

      await user.save().catch((saveError) => {
        console.error("Token cleanup error:", saveError);
      });
    }

    return res.status(500).json({
      message: "Unable to process password reset request",
      error: error.message,
    });
  }
});

// RESET PASSWORD
router.post("/reset-password/:token", async (req, res) => {
  try {
    const { password } = req.body;

    if (!password || password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters",
      });
    }

    const user = await User.findOne({
      resetPasswordTokenHash: hashToken(req.params.token),
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        message: "Reset link is invalid or expired",
      });
    }

    user.password = await bcrypt.hash(password, 12);
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpires = null;

    await user.save();

    return res.status(200).json({
      message: "Password reset successful. Please login again.",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return res.status(500).json({
      message: "Unable to reset password",
    });
  }
});

// CHANGE PASSWORD
router.post("/change-password", authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword || newPassword.length < 8) {
      return res.status(400).json({
        message: "Enter current password and a new password of at least 8 characters",
      });
    }

    const user = await User.findById(req.userId);

    if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
      return res.status(401).json({
        message: "Current password is incorrect",
      });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpires = null;

    await user.save();

    return res.status(200).json({
      message: "Password changed successfully. Login again.",
    });
  } catch (error) {
    console.error("Change password error:", error);
    return res.status(500).json({
      message: "Unable to change password",
    });
  }
});

// REQUEST EMAIL CHANGE
router.post("/change-email", authMiddleware, async (req, res) => {
  try {
    const { newEmail, currentPassword } = req.body;

    if (!newEmail || !currentPassword) {
      return res.status(400).json({
        message: "New email and current password are required",
      });
    }

    const normalizedEmail = newEmail.trim().toLowerCase();

    const user = await User.findById(req.userId);

    if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
      return res.status(401).json({
        message: "Current password is incorrect",
      });
    }

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        message: "This email is already registered",
      });
    }

    const verificationToken = createToken();

    user.pendingEmail = normalizedEmail;
    user.emailVerificationTokenHash = hashToken(verificationToken);
    user.emailVerificationExpires = Date.now() + 15 * 60 * 1000;

    await user.save();

    const verifyUrl =
      `${process.env.CLIENT_URL}/verify-email/${verificationToken}`;

    await transporter.sendMail({
      from: `"Mini Job Portal" <${process.env.EMAIL_USER}>`,
      to: normalizedEmail,
      subject: "Verify your new email address",
      html: `
        <h2>Verify New Email</h2>
        <p>Click below to confirm your new email address:</p>
        <a href="${verifyUrl}">Verify Email</a>
        <p>This link expires in 15 minutes.</p>
      `,
    });

    return res.status(200).json({
      message: "Verification link sent to your new email address",
    });
  } catch (error) {
    console.error("Change email error:", error);
    return res.status(500).json({
      message: "Unable to process email change",
    });
  }
});

// VERIFY NEW EMAIL
router.get("/verify-email/:token", async (req, res) => {
  try {
    const user = await User.findOne({
      emailVerificationTokenHash: hashToken(req.params.token),
      emailVerificationExpires: { $gt: Date.now() },
    });

    if (!user || !user.pendingEmail) {
      return res.status(400).json({
        message: "Email verification link is invalid or expired",
      });
    }

    const emailAlreadyUsed = await User.findOne({
      email: user.pendingEmail,
      _id: { $ne: user._id },
    });

    if (emailAlreadyUsed) {
      return res.status(409).json({
        message: "This email is already in use",
      });
    }

    user.email = user.pendingEmail;
    user.pendingEmail = null;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpires = null;

    await user.save();

    return res.status(200).json({
      message: "Email address updated successfully. Please login again.",
    });
  } catch (error) {
    console.error("Email verification error:", error);
    return res.status(500).json({
      message: "Unable to verify email",
    });
  }
});

module.exports = router;
