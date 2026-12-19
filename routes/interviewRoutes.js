
const express = require("express");

const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");


// =====================================================
// INTERVIEW CONTROLLER
// =====================================================

const {
    createInterview,
    getInterview,
    getInterviewHistory,
    submitAnswer,
    getJobRoles,
    completeInterview,
    getInterviewCompletionStatus
} = require("../controllers/interviewController");


// =====================================================
// QUESTION GENERATION CONTROLLER
// =====================================================

const {
    generateAndSaveQuestions
} = require("../controllers/questionGenerationController");


// =====================================================
// AI EVALUATION CONTROLLER
// =====================================================

const {
    evaluateAnswer
} = require("../controllers/aiEvaluationController");


// =====================================================
// AUTHENTICATION
// All interview routes require login.
// =====================================================

router.use(authMiddleware);


// =====================================================
// INTERVIEW CREATION
// POST /api/interviews
// Creates session and starts Gemini generation.
// =====================================================

router.post("/", createInterview);


// =====================================================
// INTERVIEW HISTORY
// GET /api/interviews/history
// Keep before GET /:id.
// =====================================================

router.get("/history", getInterviewHistory);


// =====================================================
// AVAILABLE JOB ROLES
// GET /api/interviews/job-roles
// =====================================================

router.get("/job-roles", getJobRoles);


// =====================================================
// CHECK ANSWER COMPLETION STATUS
// GET /api/interviews/:id/completion-status
// =====================================================

router.get(
    "/:id/completion-status",
    getInterviewCompletionStatus
);


// =====================================================
// RETRY QUESTION GENERATION
// POST /api/interviews/:id/generate
// =====================================================

router.post(
    "/:id/generate",
    generateAndSaveQuestions
);


// =====================================================
// SUBMIT ANSWER
// POST /api/interviews/:id/answers
// =====================================================

router.post(
    "/:id/answers",
    submitAnswer
);


// =====================================================
// EVALUATE WRITTEN OR CODING ANSWER
// POST /api/interviews/:id/responses/:responseId/evaluate
// =====================================================

router.post(
    "/:id/responses/:responseId/evaluate",
    evaluateAnswer
);


// =====================================================
// COMPLETE INTERVIEW AND CALCULATE SCORE
// POST /api/interviews/:id/complete
// =====================================================

router.post(
    "/:id/complete",
    completeInterview
);


// =====================================================
// GET ONE INTERVIEW
// GET /api/interviews/:id
// Keep after named GET routes.
// =====================================================

router.get("/:id", getInterview);


// =====================================================
// EXPORT ROUTER
// =====================================================

module.exports = router;
