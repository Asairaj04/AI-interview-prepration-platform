
const express = require("express");
const db = require("../config/db");

const router = express.Router();

// Check whether backend is working
router.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Interview Preparation Platform API is running"
    });
});

// Check whether MySQL is connected
router.get("/db-test", async (req, res) => {
    try {
        const [rows] = await db.query(
            "SELECT DATABASE() AS databaseName, NOW() AS serverTime"
        );

        res.status(200).json({
            success: true,
            message: "MySQL connected successfully",
            database: rows[0].databaseName,
            serverTime: rows[0].serverTime
        });

    } catch (error) {
        console.error("Database error:", error.message);

        res.status(500).json({
            success: false,
            message: "Database connection failed"
        });
    }
});

module.exports = router;
