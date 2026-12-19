
const db = require("../config/db");

const {
    generateInterviewQuestions
} = require("../services/interviewGenerationService");

// Prevent duplicate generation requests inside this process.
const activeGenerationSessions = new Set();


// =====================================================
// GENERATE QUESTIONS FOR AN EXISTING SESSION
// =====================================================

async function generateQuestionsForSession(sessionId, userId) {

    sessionId = Number(sessionId);
    userId = Number(userId);

    if (!Number.isInteger(sessionId) || sessionId <= 0) {
        const error = new Error("Invalid interview session ID.");
        error.statusCode = 400;
        throw error;
    }

    if (!Number.isInteger(userId) || userId <= 0) {
        const error = new Error("Invalid user ID.");
        error.statusCode = 400;
        throw error;
    }

    if (activeGenerationSessions.has(sessionId)) {
        const error = new Error(
            "Question generation is already running for this session."
        );
        error.statusCode = 409;
        throw error;
    }

    activeGenerationSessions.add(sessionId);

    let connection;
    let transactionStarted = false;
    let generationStarted = false;

    try {

        // -------------------------------------------------
        // 1. FETCH SESSION AND VERIFY OWNERSHIP
        // -------------------------------------------------

        const [sessions] = await db.execute(
            `SELECT
                s.session_id,
                s.user_id,
                s.job_role_id,
                s.custom_role,
                s.job_domain,
                s.interview_round,
                s.difficulty,
                s.total_questions,
                s.status,
                jr.role_name
             FROM interview_sessions s
             LEFT JOIN job_roles jr
                ON jr.job_role_id = s.job_role_id
             WHERE s.session_id = ?
               AND s.user_id = ?`,
            [sessionId, userId]
        );

        if (sessions.length === 0) {
            const error = new Error("Interview session not found.");
            error.statusCode = 404;
            throw error;
        }

        const session = sessions[0];

        // -------------------------------------------------
        // 2. CHECK EXISTING QUESTIONS
        // -------------------------------------------------

        const [existingRows] = await db.execute(
            `SELECT COUNT(*) AS total
             FROM generated_interview_questions
             WHERE session_id = ?`,
            [sessionId]
        );

        const existingQuestionCount =
            Number(existingRows[0].total) || 0;

        if (
            session.status === "ready" &&
            existingQuestionCount === Number(session.total_questions)
        ) {
            return {
                sessionId,
                totalQuestions: existingQuestionCount,
                status: "ready",
                alreadyGenerated: true
            };
        }

        // -------------------------------------------------
        // 3. PREVENT REGENERATION AFTER ANSWERS
        // -------------------------------------------------

        if (
            session.status === "in_progress" ||
            session.status === "completed"
        ) {
            const error = new Error(
                "Questions cannot be regenerated after the interview has started."
            );
            error.statusCode = 409;
            throw error;
        }

        if (
            !["generating", "failed", "ready"].includes(session.status)
        ) {
            const error = new Error(
                "This interview session cannot generate questions."
            );
            error.statusCode = 409;
            throw error;
        }

        const [responseRows] = await db.execute(
            `SELECT COUNT(*) AS total
             FROM interview_responses
             WHERE session_id = ?`,
            [sessionId]
        );

        if (Number(responseRows[0].total) > 0) {
            const error = new Error(
                "This session already has submitted answers and cannot be regenerated."
            );
            error.statusCode = 409;
            throw error;
        }

        // -------------------------------------------------
        // 4. MARK SESSION AS GENERATING
        // -------------------------------------------------

        await db.execute(
            `UPDATE interview_sessions
             SET status = 'generating'
             WHERE session_id = ?
               AND user_id = ?`,
            [sessionId, userId]
        );

        generationStarted = true;

        // -------------------------------------------------
        // 5. GET SELECTED TECHNOLOGIES
        // -------------------------------------------------

        const [technologyRows] = await db.execute(
            `SELECT technology_name
             FROM interview_session_technologies
             WHERE session_id = ?
             ORDER BY session_technology_id`,
            [sessionId]
        );

        const technologies = technologyRows.map(
            row => row.technology_name
        );

        if (technologies.length === 0) {
            throw new Error(
                "No technologies found for this interview."
            );
        }

        // -------------------------------------------------
        // 6. GET CUSTOM QUESTIONS
        // -------------------------------------------------

        const [customQuestionRows] = await db.execute(
            `SELECT question_text
             FROM interview_custom_questions
             WHERE session_id = ?
             ORDER BY question_order`,
            [sessionId]
        );

        const customQuestions = customQuestionRows.map(
            row => row.question_text
        );

        const requestedQuestionCount =
            Number(session.total_questions);

        if (customQuestions.length > requestedQuestionCount) {
            throw new Error(
                "Custom questions exceed the requested question count."
            );
        }

        // -------------------------------------------------
        // 7. GENERATE QUESTIONS USING GEMINI
        // -------------------------------------------------

        const questions = await generateInterviewQuestions({

            jobRole: session.role_name || session.custom_role,

            jobDomain: session.job_domain,

            technologies,

            interviewRound: session.interview_round,

            difficulty: session.difficulty,

            totalQuestions: requestedQuestionCount,

            customQuestions

        });

        if (!Array.isArray(questions) || questions.length === 0) {
            throw new Error(
                "Gemini did not generate any interview questions."
            );
        }

        if (questions.length !== requestedQuestionCount) {
            throw new Error(
                `Expected ${requestedQuestionCount} questions, but Gemini generated ${questions.length}.`
            );
        }

        // -------------------------------------------------
        // 8. VALIDATE QUESTIONS INCLUDING TOPIC
        // -------------------------------------------------

        for (const [index, question] of questions.entries()) {

            if (
                !question ||
                !["mcq", "text", "code"].includes(question.question_type) ||
                typeof question.question_text !== "string" ||
                !question.question_text.trim() ||
                typeof question.topic !== "string" ||
                !question.topic.trim() ||
                question.topic.length > 100
            ) {
                throw new Error(
                    `Gemini returned an invalid question or topic at question ${index + 1}.`
                );
            }
        }

        // -------------------------------------------------
        // 9. OPEN DATABASE TRANSACTION
        // -------------------------------------------------

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        // -------------------------------------------------
        // 10. REMOVE OLD QUESTIONS IF REGENERATING
        // -------------------------------------------------

        await connection.execute(
            `DELETE FROM generated_interview_questions
             WHERE session_id = ?`,
            [sessionId]
        );

        // -------------------------------------------------
        // 11. SAVE QUESTIONS INCLUDING TOPICS
        // -------------------------------------------------

        for (const [index, question] of questions.entries()) {

            await connection.execute(
                `INSERT INTO generated_interview_questions
                (
                    session_id,
                    question_order,
                    question_type,
                    topic,
                    question_text,
                    options_json,
                    correct_answer,
                    explanation,
                    concept_summary,
                    memory_trick,
                    evaluation_criteria,
                    marks
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    sessionId,
                    index + 1,
                    question.question_type,
                    question.topic.trim(),
                    question.question_text.trim(),
                    JSON.stringify(question.options || []),
                    question.correct_answer || null,
                    question.explanation || "",
                    question.concept_summary || "",
                    question.memory_trick || "",
                    JSON.stringify(question.evaluation_criteria || []),
                    Number(question.marks) > 0
                        ? Number(question.marks)
                        : 2
                ]
            );
        }

        // -------------------------------------------------
        // 12. MARK SESSION READY
        // -------------------------------------------------

        await connection.execute(
            `UPDATE interview_sessions
             SET status = 'ready'
             WHERE session_id = ?
               AND user_id = ?`,
            [sessionId, userId]
        );

        // -------------------------------------------------
        // 13. COMMIT
        // -------------------------------------------------

        await connection.commit();
        transactionStarted = false;

        console.log(
            `Session ${sessionId}: ${questions.length} questions with topics saved successfully.`
        );

        return {
            sessionId,
            totalQuestions: questions.length,
            customQuestionsIncluded: customQuestions.length,
            status: "ready"
        };

    } catch (error) {

        if (connection && transactionStarted) {

            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    "Question generation rollback error:",
                    rollbackError
                );
            }
        }

        if (generationStarted) {

            await db.execute(
                `UPDATE interview_sessions
                 SET status = 'failed'
                 WHERE session_id = ?
                   AND user_id = ?
                   AND status = 'generating'`,
                [sessionId, userId]
            ).catch(statusError => {
                console.error(
                    "Unable to update generation status:",
                    statusError
                );
            });
        }

        console.error(
            `Question generation failed for session ${sessionId}:`,
            error
        );

        throw error;

    } finally {

        if (connection) {
            connection.release();
        }

        activeGenerationSessions.delete(sessionId);
    }
}


// =====================================================
// MANUAL GENERATION API
// POST /api/interviews/:id/generate
// =====================================================

async function generateAndSaveQuestions(req, res) {

    try {

        const result = await generateQuestionsForSession(
            req.params.id,
            req.user.userId
        );

        return res.status(201).json({

            success: true,

            message: result.alreadyGenerated
                ? "Interview questions are already ready."
                : "AI interview questions generated and saved successfully.",

            ...result

        });

    } catch (error) {

        return res.status(error.statusCode || 500).json({

            success: false,

            message: error.message ||
                "Unable to generate interview questions."

        });
    }
}


// =====================================================
// EXPORT
// =====================================================

module.exports = {
    generateAndSaveQuestions,
    generateQuestionsForSession
};
