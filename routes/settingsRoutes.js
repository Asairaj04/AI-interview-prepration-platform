
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const settingsController = require("../controllers/settingsController");

// All settings routes require authentication.
router.use(authMiddleware);

// Account profile
router.get("/account", settingsController.getAccount);
router.put("/account", settingsController.updateAccount);

// Password management
router.put("/password", settingsController.updatePassword);

// Account security
router.get("/security", settingsController.getSecurity);
router.post("/logout-all", settingsController.logoutAll);

// Account data
router.get("/export", settingsController.exportData);

// Account deletion
router.delete("/account", settingsController.deleteAccount);

module.exports = router;
