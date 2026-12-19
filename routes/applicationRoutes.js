
const express = require("express");
const router = express.Router();

const Application = require("../models/Application");
const Job = require("../models/Job");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

// User applies for a job
router.post("/", authMiddleware, async (req, res) => {
    try {
        const { jobId } = req.body;

        if (!jobId) {
            return res.status(400).json({
                message: "Job ID is required",
            });
        }

        const job = await Job.findById(jobId);

        if (!job) {
            return res.status(404).json({
                message: "Job not found",
            });
        }

        const application = await Application.create({
            user: req.userId,
            job: jobId,
        });

        res.status(201).json({
            message: "Application submitted successfully",
            application,
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "You have already applied for this job",
            });
        }

        res.status(500).json({
            message: "Application failed",
            error: error.message,
        });
    }
});

// User sees their own applications
router.get("/my", authMiddleware, async (req, res) => {
    try {
        const applications = await Application.find({
            user: req.userId,
        })
            .populate("job")
            .sort({ createdAt: -1 });

        res.json(applications);
    } catch (error) {
        res.status(500).json({
            message: "Could not fetch applications",
        });
    }
});

// Admin sees all applications and applicant profiles
router.get(
    "/admin",
    authMiddleware,
    adminMiddleware,
    async (req, res) => {
        try {
            const applications = await Application.find()
                .populate("user", "-password")
                .populate("job")
                .sort({ createdAt: -1 });

            res.json(applications);
        } catch (error) {
            res.status(500).json({
                message: "Could not fetch all applications",
            });
        }
    }
);

module.exports = router;
