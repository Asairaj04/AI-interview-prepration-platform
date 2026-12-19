
const db = require("../config/db");

const {
    generateQuestionsForSession
} = require("./questionGenerationController");

const allowedRounds = [
    "technical",
    "hr",
    "coding",
    "mixed"
];

const allowedDifficulties = [
    "easy",
    "medium",
    "hard"
];


// =====================================================
// HELPER: PARSE OPTIONS
// =====================================================

function parseOptions(value) {

    if (!value) {
        return [];
    }

    if (Array.isArray(value)) {
        return value;
    }

    if (typeof value === "string") {

        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    return [];
}


// =====================================================
// CREATE INTERVIEW SESSION
// POST /api/interviews
//
// 1. Save session.
// 2. Save technologies.
// 3. Save custom questions.
// 4. Commit transaction.
// 5. Start Gemini generation automatically.
// 6. Return session ID immediately.
// =====================================================

exports.createInterview = async (req, res) => {

    let connection;
    let transactionStarted = false;

    try {

        const {
            jobRoleId,
            customRole,
            jobDomain,
            technologies,
            interviewRound,
            difficulty,
            totalQuestions,
            customQuestions
        } = req.body;

        // -------------------------------------------------
        // 1. VALIDATE ROLE
        // -------------------------------------------------

        const roleId =
            jobRoleId === undefined ||
            jobRoleId === null ||
            jobRoleId === ""
                ? null
                : Number(jobRoleId);

        const cleanCustomRole =
            typeof customRole === "string"
                ? customRole.trim()
                : "";

        const cleanJobDomain =
            typeof jobDomain === "string"
                ? jobDomain.trim()
                : "";

        if (roleId === null && !cleanCustomRole) {
            return res.status(400).json({
                success: false,
                message: "Select a job role or enter a custom role."
            });
        }

        if (
            roleId !== null &&
            (!Number.isInteger(roleId) || roleId <= 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid job role ID."
            });
        }

        if (cleanCustomRole.length > 150) {
            return res.status(400).json({
                success: false,
                message: "Custom role cannot exceed 150 characters."
            });
        }

        if (!cleanJobDomain || cleanJobDomain.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Please select a valid job domain."
            });
        }

        // -------------------------------------------------
        // 2. VALIDATE INTERVIEW SETTINGS
        // -------------------------------------------------

        const cleanRound =
            String(interviewRound || "").toLowerCase();

        const cleanDifficulty =
            String(difficulty || "medium").toLowerCase();

        const questionCount =
            Number(totalQuestions || 10);

        if (!allowedRounds.includes(cleanRound)) {
            return res.status(400).json({
                success: false,
                message: "Invalid interview round."
            });
        }

        if (!allowedDifficulties.includes(cleanDifficulty)) {
            return res.status(400).json({
                success: false,
                message: "Invalid difficulty."
            });
        }

        if (
            !Number.isInteger(questionCount) ||
            questionCount < 1 ||
            questionCount > 30
        ) {
            return res.status(400).json({
                success: false,
                message: "Question count must be between 1 and 30."
            });
        }

        // -------------------------------------------------
        // 3. VALIDATE TECHNOLOGIES
        // -------------------------------------------------

        if (
            !Array.isArray(technologies) ||
            technologies.length < 1 ||
            technologies.length > 30
        ) {
            return res.status(400).json({
                success: false,
                message: "Select between 1 and 30 technologies."
            });
        }

        if (
            technologies.some(item =>
                typeof item !== "string" ||
                !item.trim() ||
                item.trim().length > 100
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid technology names."
            });
        }

        const cleanTechnologies = [
            ...new Set(
                technologies.map(item => item.trim())
            )
        ];

        // -------------------------------------------------
        // 4. VALIDATE CUSTOM QUESTIONS
        // -------------------------------------------------

        const submittedCustomQuestions =
            customQuestions === undefined
                ? []
                : customQuestions;

        if (
            !Array.isArray(submittedCustomQuestions) ||
            submittedCustomQuestions.length > 10
        ) {
            return res.status(400).json({
                success: false,
                message: "You can add a maximum of 10 custom questions."
            });
        }

        if (submittedCustomQuestions.length > questionCount) {
            return res.status(400).json({
                success: false,
                message:
                    "Custom questions cannot exceed the total interview question count."
            });
        }

        if (
            submittedCustomQuestions.some(question =>
                typeof question !== "string" ||
                !question.trim() ||
                question.trim().length > 2000
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid custom questions."
            });
        }

        const cleanCustomQuestions =
            submittedCustomQuestions.map(question => question.trim());

        // -------------------------------------------------
        // 5. CREATE DATABASE CONNECTION
        // -------------------------------------------------

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        // -------------------------------------------------
        // 6. VERIFY SELECTED DATABASE ROLE
        // -------------------------------------------------

        if (roleId !== null) {

            const [roles] = await connection.execute(
                `SELECT job_role_id
                 FROM job_roles
                 WHERE job_role_id = ?`,
                [roleId]
            );

            if (roles.length === 0) {
                await connection.rollback();
                transactionStarted = false;

                return res.status(404).json({
                    success: false,
                    message: "Selected job role does not exist."
                });
            }
        }

        // -------------------------------------------------
        // 7. CREATE INTERVIEW SESSION
        // -------------------------------------------------

        const [sessionResult] = await connection.execute(
            `INSERT INTO interview_sessions
            (
                user_id,
                job_role_id,
                custom_role,
                job_domain,
                interview_round,
                difficulty,
                total_questions,
                status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, 'generating')`,
            [
                req.user.userId,
                roleId,
                cleanCustomRole || null,
                cleanJobDomain,
                cleanRound,
                cleanDifficulty,
                questionCount
            ]
        );

        const sessionId = sessionResult.insertId;

        // -------------------------------------------------
        // 8. SAVE SELECTED TECHNOLOGIES
        // -------------------------------------------------

        for (const technology of cleanTechnologies) {

            await connection.execute(
                `INSERT INTO interview_session_technologies
                (session_id, technology_name)
                VALUES (?, ?)`,
                [sessionId, technology]
            );
        }

        // -------------------------------------------------
        // 9. SAVE STUDENT CUSTOM QUESTIONS
        // -------------------------------------------------

        for (
            let index = 0;
            index < cleanCustomQuestions.length;
            index++
        ) {

            await connection.execute(
                `INSERT INTO interview_custom_questions
                (session_id, question_order, question_text)
                VALUES (?, ?, ?)`,
                [
                    sessionId,
                    index + 1,
                    cleanCustomQuestions[index]
                ]
            );
        }

        // -------------------------------------------------
        // 10. COMMIT SESSION BEFORE STARTING GEMINI
        // -------------------------------------------------

        await connection.commit();
        transactionStarted = false;

        // -------------------------------------------------
        // 11. START QUESTION GENERATION AUTOMATICALLY
        // -------------------------------------------------

        const generationUserId = req.user.userId;

        setImmediate(() => {

            generateQuestionsForSession(
                sessionId,
                generationUserId
            )
            .then(result => {

                console.log(
                    `Session ${sessionId} generation completed:`,
                    result.status
                );

            })
            .catch(error => {

                console.error(
                    `Background generation failed for session ${sessionId}:`,
                    error.message
                );

            });

        });

        // -------------------------------------------------
        // 12. RETURN SESSION DETAILS IMMEDIATELY
        // -------------------------------------------------

        return res.status(201).json({
            success: true,
            message:
                "Interview session created. AI question generation has started automatically.",
            sessionId,
            interview: {
                sessionId,
                jobRoleId: roleId,
                customRole: cleanCustomRole || null,
                jobDomain: cleanJobDomain,
                technologies: cleanTechnologies,
                customQuestions: cleanCustomQuestions,
                interviewRound: cleanRound,
                difficulty: cleanDifficulty,
                totalQuestions: questionCount,
                status: "generating"
            }
        });

    } catch (error) {

        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error("Create interview error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create interview session."
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
};


// =====================================================
// GET INTERVIEW DETAILS
// GET /api/interviews/:id
// =====================================================

exports.getInterview = async (req, res) => {

    try {

        const sessionId = Number(req.params.id);

        if (!Number.isInteger(sessionId) || sessionId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid interview session ID."
            });
        }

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
                s.started_at,
                s.completed_at,
                s.created_at,
                jr.role_name
             FROM interview_sessions s
             LEFT JOIN job_roles jr
                ON jr.job_role_id = s.job_role_id
             WHERE s.session_id = ?
               AND s.user_id = ?`,
            [sessionId, req.user.userId]
        );

        if (sessions.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Interview session not found."
            });
        }

        const [technologyRows] = await db.execute(
            `SELECT technology_name
             FROM interview_session_technologies
             WHERE session_id = ?
             ORDER BY session_technology_id`,
            [sessionId]
        );

        const [questions] = await db.execute(
            `SELECT
                question_id,
                question_order,
                question_type,
                question_text,
                options_json,
                marks
             FROM generated_interview_questions
             WHERE session_id = ?
             ORDER BY question_order`,
            [sessionId]
        );

        // Never send correct answers or evaluation criteria
        // to the browser.
        const safeQuestions = questions.map(question => ({
            questionId: question.question_id,
            questionOrder: question.question_order,
            questionType: question.question_type,
            questionText: question.question_text,
            options: parseOptions(question.options_json),
            marks: Number(question.marks)
        }));

        return res.status(200).json({
            success: true,
            interview: {
                ...sessions[0],
                technologies: technologyRows.map(
                    row => row.technology_name
                ),
                questions: safeQuestions
            }
        });

    } catch (error) {

        console.error("Get interview error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve interview."
        });
    }
};


// =====================================================
// GET USER INTERVIEW HISTORY
// GET /api/interviews/history
// =====================================================


// =====================================================
// GET USER INTERVIEW HISTORY WITH SCORES
// GET /api/interviews/history
// =====================================================



exports.getInterviewHistory = async (req, res) => {
    try {
        const userId = req.user.userId;

        const [sessions] = await db.execute(
            `SELECT
                s.session_id,
                COALESCE(jr.role_name, s.custom_role) AS job_role,
                s.interview_round,
                s.difficulty,
                s.total_questions,
                s.status,
                s.started_at,
                s.completed_at,
                s.created_at,

                COALESCE(sc.generated_questions, 0) AS generated_questions,

                (
                    SELECT COUNT(DISTINCT r.question_id)
                    FROM interview_responses r
                    WHERE r.session_id = s.session_id
                ) AS answered_questions,

                COALESCE(sc.maximum_marks, 0) AS maximum_marks,
                COALESCE(sc.obtained_marks, 0) AS obtained_marks,

                CASE
                    WHEN COALESCE(sc.maximum_marks, 0) > 0
                    THEN ROUND(
                        COALESCE(sc.obtained_marks, 0) * 100.0
                        / sc.maximum_marks,
                        2
                    )
                    ELSE 0
                END AS score_percentage

            FROM interview_sessions s

            LEFT JOIN job_roles jr
                ON jr.job_role_id = s.job_role_id

            LEFT JOIN (
                SELECT
                    q.session_id,
                    COUNT(q.question_id) AS generated_questions,
                    COALESCE(SUM(q.marks), 0) AS maximum_marks,
                    COALESCE(SUM(r.marks_obtained), 0) AS obtained_marks

                FROM generated_interview_questions q

                LEFT JOIN (
                    SELECT
                        session_id,
                        question_id,
                        MAX(COALESCE(marks_obtained, 0)) AS marks_obtained
                    FROM interview_responses
                    GROUP BY session_id, question_id
                ) r
                    ON r.session_id = q.session_id
                    AND r.question_id = q.question_id

                GROUP BY q.session_id
            ) sc
                ON sc.session_id = s.session_id

            WHERE s.user_id = ?

            ORDER BY s.created_at DESC`,
            [userId]
        );

        return res.status(200).json({
            success: true,
            count: sessions.length,
            interviews: sessions
        });

    } catch (error) {
        console.error("Interview history error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve interview history."
        });
    }
};





// =====================================================
// SUBMIT INTERVIEW ANSWER
// POST /api/interviews/:id/answers
// =====================================================

exports.submitAnswer = async (req, res) => {

    let connection;
    let transactionStarted = false;

    try {

        const sessionId = Number(req.params.id);

        const {
            questionId,
            selectedOption,
            answerText
        } = req.body;

        const questionIdNumber = Number(questionId);

        if (
            !Number.isInteger(sessionId) ||
            sessionId <= 0 ||
            !Number.isInteger(questionIdNumber) ||
            questionIdNumber <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid session or question ID."
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        // Verify session owner and status.
        const [sessions] = await connection.execute(
            `SELECT session_id, status
             FROM interview_sessions
             WHERE session_id = ?
               AND user_id = ?
             FOR UPDATE`,
            [sessionId, req.user.userId]
        );

        if (sessions.length === 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                success: false,
                message: "Interview session not found."
            });
        }

        const session = sessions[0];

        if (!["ready", "in_progress"].includes(session.status)) {

            await connection.rollback();
            transactionStarted = false;

            return res.status(409).json({
                success: false,
                message: "This interview is not ready for answers."
            });
        }

        // Verify that the question belongs to this session.
        const [questions] = await connection.execute(
            `SELECT
                question_id,
                question_type,
                question_text,
                options_json,
                correct_answer,
                explanation,
                concept_summary,
                memory_trick,
                marks
             FROM generated_interview_questions
             WHERE question_id = ?
               AND session_id = ?`,
            [questionIdNumber, sessionId]
        );

        if (questions.length === 0) {

            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                success: false,
                message: "Question not found in this interview."
            });
        }

        const question = questions[0];

        // Prevent duplicate answers.
        const [existingResponses] = await connection.execute(
            `SELECT response_id
             FROM interview_responses
             WHERE session_id = ?
               AND question_id = ?
             LIMIT 1`,
            [sessionId, questionIdNumber]
        );

        if (existingResponses.length > 0) {

            await connection.rollback();
            transactionStarted = false;

            return res.status(409).json({
                success: false,
                message: "You have already answered this question."
            });
        }

        let cleanSelectedOption = null;
        let cleanAnswerText = null;
        let isCorrect = null;
        let marksObtained = null;

        // -------------------------------------------------
        // MCQ ANSWER
        // -------------------------------------------------

        if (question.question_type === "mcq") {

            if (
                typeof selectedOption !== "string" ||
                !selectedOption.trim()
            ) {
                await connection.rollback();
                transactionStarted = false;

                return res.status(400).json({
                    success: false,
                    message: "Please select an answer option."
                });
            }

            cleanSelectedOption = selectedOption.trim();

            const options = parseOptions(question.options_json);

            const selectedExists = options.some(option =>
                String(option.label).toUpperCase() ===
                cleanSelectedOption.toUpperCase()
            );

            if (!selectedExists) {

                await connection.rollback();
                transactionStarted = false;

                return res.status(400).json({
                    success: false,
                    message: "Selected option is invalid."
                });
            }

            isCorrect =
                cleanSelectedOption.toUpperCase() ===
                String(question.correct_answer || "")
                    .trim()
                    .toUpperCase();

            marksObtained = isCorrect
                ? Number(question.marks)
                : 0;
        }

        // -------------------------------------------------
        // TEXT OR CODE ANSWER
        // -------------------------------------------------

        else {

            if (
                typeof answerText !== "string" ||
                !answerText.trim()
            ) {
                await connection.rollback();
                transactionStarted = false;

                return res.status(400).json({
                    success: false,
                    message: "Please enter your answer."
                });
            }

            if (answerText.trim().length > 10000) {

                await connection.rollback();
                transactionStarted = false;

                return res.status(400).json({
                    success: false,
                    message: "Answer cannot exceed 10000 characters."
                });
            }

            cleanAnswerText = answerText.trim();
        }

        // -------------------------------------------------
        // SAVE RESPONSE
        // -------------------------------------------------

        const [responseResult] = await connection.execute(
            `INSERT INTO interview_responses
            (
                session_id,
                question_id,
                selected_option,
                answer_text,
                is_correct,
                marks_obtained
            )
            VALUES (?, ?, ?, ?, ?, ?)`,
            [
                sessionId,
                questionIdNumber,
                cleanSelectedOption,
                cleanAnswerText,
                isCorrect,
                marksObtained
            ]
        );

        await connection.execute(
            `UPDATE interview_sessions
             SET status = 'in_progress',
                 started_at = COALESCE(started_at, NOW())
             WHERE session_id = ?`,
            [sessionId]
        );

        await connection.commit();
        transactionStarted = false;

        let feedback = null;

        if (question.question_type === "mcq") {

            feedback = {
                evaluationResult: isCorrect
                    ? "correct"
                    : "incorrect",

                correctAnswer: question.correct_answer,
                explanation: question.explanation,
                conceptSummary: question.concept_summary,
                memoryTrick: question.memory_trick,
                marksObtained
            };
        }

        return res.status(201).json({
            success: true,
            message: "Answer submitted successfully.",
            responseId: responseResult.insertId,
            feedback
        });

    } catch (error) {

        if (connection && transactionStarted) {
            await connection.rollback();
        }

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "You have already answered this question."
            });
        }

        console.error("Submit answer error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to submit answer."
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
};


// =====================================================
// GET AVAILABLE JOB ROLES
// GET /api/interviews/job-roles
// =====================================================

exports.getJobRoles = async (req, res) => {

    try {

        const [roles] = await db.execute(
            `SELECT
                job_role_id AS jobRoleId,
                role_name AS roleName
             FROM job_roles
             ORDER BY role_name ASC`
        );

        return res.status(200).json({
            success: true,
            count: roles.length,
            jobRoles: roles
        });

    } catch (error) {

        console.error("Get job roles error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve job roles."
        });
    }
};


// =====================================================
// CHECK COMPLETION STATUS USING MYSQL
// GET /api/interviews/:id/completion-status
// =====================================================

exports.getInterviewCompletionStatus = async (req, res) => {

    try {

        const sessionId = Number(req.params.id);

        if (!Number.isInteger(sessionId) || sessionId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid interview session ID."
            });
        }

        const [sessions] = await db.execute(
            `SELECT session_id, status
             FROM interview_sessions
             WHERE session_id = ?
               AND user_id = ?`,
            [sessionId, req.user.userId]
        );

        if (sessions.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Interview session not found."
            });
        }

        const [rows] = await db.execute(
            `SELECT
                COUNT(*) AS total_questions,

                COALESCE(SUM(
                    CASE
                        WHEN EXISTS (
                            SELECT 1
                            FROM interview_responses r
                            WHERE r.session_id = q.session_id
                              AND r.question_id = q.question_id
                              AND (
                                (
                                    q.question_type = 'mcq'
                                    AND NULLIF(TRIM(r.selected_option), '') IS NOT NULL
                                )
                                OR
                                (
                                    q.question_type IN ('text', 'code')
                                    AND NULLIF(TRIM(r.answer_text), '') IS NOT NULL
                                )
                              )
                        )
                        THEN 1
                        ELSE 0
                    END
                ), 0) AS answered_questions,

                COALESCE(SUM(
                    CASE
                        WHEN q.question_type IN ('text', 'code')
                         AND EXISTS (
                            SELECT 1
                            FROM interview_responses r
                            WHERE r.session_id = q.session_id
                              AND r.question_id = q.question_id
                              AND NULLIF(TRIM(r.answer_text), '') IS NOT NULL
                         )
                         AND NOT EXISTS (
                            SELECT 1
                            FROM interview_responses r
                            INNER JOIN interview_feedback f
                                ON f.response_id = r.response_id
                            WHERE r.session_id = q.session_id
                              AND r.question_id = q.question_id
                         )
                        THEN 1
                        ELSE 0
                    END
                ), 0) AS pending_evaluations

             FROM generated_interview_questions q
             WHERE q.session_id = ?`,
            [sessionId]
        );

        const totalQuestions =
            Number(rows[0].total_questions) || 0;

        const answeredQuestions =
            Number(rows[0].answered_questions) || 0;

        const pendingEvaluations =
            Number(rows[0].pending_evaluations) || 0;

        const unansweredQuestions =
            Math.max(0, totalQuestions - answeredQuestions);

        const canCalculateScore =
            totalQuestions > 0 &&
            unansweredQuestions === 0 &&
            pendingEvaluations === 0;

        return res.status(200).json({
            success: true,
            completionStatus: {
                totalQuestions,
                answeredQuestions,
                unansweredQuestions,
                pendingEvaluations,
                canCalculateScore
            }
        });

    } catch (error) {

        console.error(
            "Interview completion status error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to check interview answer status."
        });
    }
};


// =====================================================
// COMPLETE INTERVIEW AND CALCULATE FINAL SCORE
// POST /api/interviews/:id/complete
// =====================================================

exports.completeInterview = async (req, res) => {

    let connection;
    let transactionStarted = false;

    try {

        const sessionId = Number(req.params.id);

        if (!Number.isInteger(sessionId) || sessionId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid interview session ID."
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        // Verify session ownership and lock the session row.
        const [sessions] = await connection.execute(
            `SELECT session_id, status
             FROM interview_sessions
             WHERE session_id = ?
               AND user_id = ?
             FOR UPDATE`,
            [sessionId, req.user.userId]
        );

        if (sessions.length === 0) {

            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                success: false,
                message: "Interview session not found."
            });
        }

        // Check total and answered questions.
        const [completionRows] = await connection.execute(
            `SELECT
                COUNT(*) AS total_questions,

                COALESCE(SUM(
                    CASE
                        WHEN EXISTS (
                            SELECT 1
                            FROM interview_responses r
                            WHERE r.session_id = q.session_id
                              AND r.question_id = q.question_id
                              AND (
                                (
                                    q.question_type = 'mcq'
                                    AND NULLIF(TRIM(r.selected_option), '') IS NOT NULL
                                )
                                OR
                                (
                                    q.question_type IN ('text', 'code')
                                    AND NULLIF(TRIM(r.answer_text), '') IS NOT NULL
                                )
                              )
                        )
                        THEN 1
                        ELSE 0
                    END
                ), 0) AS answered_questions

             FROM generated_interview_questions q
             WHERE q.session_id = ?`,
            [sessionId]
        );

        const totalQuestions =
            Number(completionRows[0].total_questions) || 0;

        const answeredQuestions =
            Number(completionRows[0].answered_questions) || 0;

        if (totalQuestions === 0) {

            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "No questions found for this interview."
            });
        }

        if (answeredQuestions !== totalQuestions) {

            await connection.rollback();
            transactionStarted = false;

            return res.status(409).json({
                success: false,
                message:
                    `Interview incomplete. ${answeredQuestions} of ${totalQuestions} questions have been answered.`
            });
        }

        // Check written and coding AI evaluations.
        const [pendingRows] = await connection.execute(
            `SELECT COUNT(*) AS pending_count
             FROM generated_interview_questions q
             INNER JOIN interview_responses r
                ON r.session_id = q.session_id
               AND r.question_id = q.question_id
             LEFT JOIN interview_feedback f
                ON f.response_id = r.response_id
             WHERE q.session_id = ?
               AND q.question_type IN ('text', 'code')
               AND NULLIF(TRIM(r.answer_text), '') IS NOT NULL
               AND f.response_id IS NULL`,
            [sessionId]
        );

        const pendingEvaluations =
            Number(pendingRows[0].pending_count) || 0;

        if (pendingEvaluations > 0) {

            await connection.rollback();
            transactionStarted = false;

            return res.status(409).json({
                success: false,
                message:
                    "Please complete all written and coding answer evaluations before calculating your score."
            });
        }

        // Maximum marks from generated questions.
        const [maximumRows] = await connection.execute(
            `SELECT COALESCE(SUM(marks), 0) AS maximum_marks
             FROM generated_interview_questions
             WHERE session_id = ?`,
            [sessionId]
        );

        // Obtained marks and correct answers.
        const [scoreRows] = await connection.execute(
            `SELECT
                COALESCE(SUM(r.marks_obtained), 0) AS obtained_marks,

                COALESCE(SUM(
                    CASE
                        WHEN r.is_correct = 1 THEN 1
                        ELSE 0
                    END
                ), 0) AS correct_answers

             FROM interview_responses r
             INNER JOIN generated_interview_questions q
                ON q.question_id = r.question_id
               AND q.session_id = r.session_id
             WHERE r.session_id = ?`,
            [sessionId]
        );

        const maximumMarks =
            Number(maximumRows[0].maximum_marks) || 0;

        const obtainedMarks =
            Number(scoreRows[0].obtained_marks) || 0;

        const correctAnswers =
            Number(scoreRows[0].correct_answers) || 0;

        const percentage = maximumMarks > 0
            ? Number(
                ((obtainedMarks / maximumMarks) * 100).toFixed(2)
            )
            : 0;

        // Mark the interview completed.
        await connection.execute(
            `UPDATE interview_sessions
             SET status = 'completed',
                 completed_at = COALESCE(completed_at, NOW())
             WHERE session_id = ?
               AND user_id = ?`,
            [sessionId, req.user.userId]
        );

        await connection.commit();
        transactionStarted = false;

        return res.status(200).json({
            success: true,
            message: "Interview completed successfully.",
            result: {
                sessionId,
                totalQuestions,
                attemptedQuestions: answeredQuestions,
                correctAnswers,
                maximumMarks: Number(maximumMarks.toFixed(2)),
                obtainedMarks: Number(obtainedMarks.toFixed(2)),
                percentage
            }
        });

    } catch (error) {

        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error("Complete interview error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to complete interview."
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
};
