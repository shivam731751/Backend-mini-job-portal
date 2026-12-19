
const express = require("express");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();

// GET: Logged-in user's profile
router.get("/", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.userId).select("-password");

        if (!user) {
            return res.status(404).json({
                message: "User not found",
            });
        }

        res.status(200).json({
            message: "Profile fetched successfully",
            user,
        });
    } catch (error) {
        console.error("Profile fetch error:", error);

        res.status(500).json({
            message: "Failed to fetch profile",
        });
    }
});

// PUT: Update logged-in user's profile
router.put(
    "/",
    authMiddleware,
    upload.fields([
        { name: "profilePhoto", maxCount: 1 },
        { name: "resume", maxCount: 1 },
    ]),
    async (req, res) => {
        try {
            const {
                name,
                phone,
                location,
                bio,
                skills,
                educationLevel,
                college,
                degree,
                passingYear,
            } = req.body;

            const updateData = {
                name,
                phone,
                location,
                bio,
                educationLevel,
                college,
                degree,
                passingYear: passingYear ? Number(passingYear) : null,
            };

            if (skills !== undefined) {
                updateData.skills = Array.isArray(skills)
                    ? skills
                    : skills.split(",").map((skill) => skill.trim()).filter(Boolean);
            }

            if (req.files?.profilePhoto?.[0]) {
                updateData.profilePhoto =
                    `/uploads/${req.files.profilePhoto[0].filename}`;
            }

            if (req.files?.resume?.[0]) {
                updateData.resume =
                    `/uploads/${req.files.resume[0].filename}`;
            }

            // Do not overwrite name with undefined
            Object.keys(updateData).forEach((key) => {
                if (updateData[key] === undefined) {
                    delete updateData[key];
                }
            });

            const user = await User.findByIdAndUpdate(
                req.userId,
                { $set: updateData },
                {
                    new: true,
                    runValidators: true,
                }
            ).select("-password");

            if (!user) {
                return res.status(404).json({
                    message: "User not found",
                });
            }

            res.status(200).json({
                message: "Profile updated successfully",
                user,
            });
        } catch (error) {
            console.error("Profile update error:", error);

            res.status(500).json({
                message: "Failed to update profile",
            });
        }
    }
);

module.exports = router;