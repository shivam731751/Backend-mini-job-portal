
const express = require("express");
const Job = require("../models/Job");

const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

// GET: All jobs (accessible to logged-in users)
router.get("/", authMiddleware, async (req, res) => {
  try {
    const jobs = await Job.find();
    res.status(200).json(jobs);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch jobs" });
  }
});

// POST: Only admin can create a job
router.post("/", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const newJob = await Job.create(req.body);
    res.status(201).json(newJob);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// DELETE: Only admin can delete a job
router.delete("/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const deletedJob = await Job.findByIdAndDelete(req.params.id);

    if (!deletedJob) {
      return res.status(404).json({
        message: "Job not found",
      });
    }

    res.status(200).json({
      message: "Job deleted successfully",
      job: deletedJob,
    });
  } catch (error) {
    res.status(400).json({
      message: "Invalid job ID",
    });
  }
});

module.exports = router;
