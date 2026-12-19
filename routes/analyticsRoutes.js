
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
    getPerformanceAnalytics
} = require("../controllers/analyticsController");

// All analytics APIs require login.
router.use(authMiddleware);

// GET /api/analytics/performance
// Optional query: ?period=all, ?period=30, ?period=90
router.get(
    "/performance",
    getPerformanceAnalytics
);

module.exports = router;
