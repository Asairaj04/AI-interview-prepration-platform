
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const resumeUpload = require("../middleware/resumeUpload");

const {
    uploadResume
} = require("../controllers/resumeController");

const {
    createResumeInterview
} = require("../controllers/resumeInterviewController");

// All resume APIs require authentication.
router.use(authMiddleware);

// Test API.
router.get("/test", (req, res) => {
    return res.status(200).json({
        success: true,
        message: "Resume interview API is working",
        userId: req.user.userId
    });
});

// Upload and extract resume text.
router.post(
    "/upload",
    resumeUpload.single("resume"),
    uploadResume
);

// Generate and save a personalised resume interview.
router.post(
    "/generate-interview",
    createResumeInterview
);

module.exports = router;
