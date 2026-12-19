
const db = require("../config/db");

const {
    generateResumeInterviewContent
} = require("../services/resumeInterviewAIService");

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
// HELPERS
// =====================================================

function cleanStringArray(values, limit = 30) {

    if (!Array.isArray(values)) {
        return [];
    }

    return [
        ...new Set(
            values
                .filter(value => typeof value === "string")
                .map(value => value.trim())
                .filter(value => value.length > 0 && value.length <= 100)
        )
    ].slice(0, limit);
}


function normaliseMcqOptions(options) {

    if (!Array.isArray(options) || options.length !== 4) {
        throw new Error(
            "Every MCQ must contain exactly four options."
        );
    }

    const labels = ["A", "B", "C", "D"];

    return options.map((option, index) => {

        if (typeof option === "string") {
            return {
                label: labels[index],
                text: option.trim()
            };
        }

        if (!option || typeof option !== "object") {
            throw new Error("Invalid MCQ option.");
        }

        return {
            label: labels[index],
            text: String(
                option.text || option.value || option.label || ""
            ).trim()
        };

    });
}


function normaliseCorrectAnswer(answer, options) {

    if (!answer) {
        throw new Error("MCQ is missing its correct answer.");
    }

    const value = String(answer).trim();

    const matchingOption = options.find(option =>
        option.label.toUpperCase() === value.toUpperCase() ||
        option.text.toLowerCase() === value.toLowerCase()
    );

    if (!matchingOption) {
        throw new Error(
            "MCQ correct answer does not match any option."
        );
    }

    return matchingOption.label;
}


function normaliseQuestion(question, index) {

    if (!question || typeof question !== "object") {
        throw new Error(`Invalid generated question ${index + 1}.`);
    }

    const questionType = String(
        question.type || question.question_type || ""
    ).toLowerCase();

    const questionText = String(
        question.question || question.question_text || ""
    ).trim();

    if (!["mcq", "text", "code"].includes(questionType)) {
        throw new Error(
            `Question ${index + 1} has an invalid question type.`
        );
    }

    if (!questionText) {
        throw new Error(
            `Question ${index + 1} has empty question text.`
        );
    }

    let options = [];
    let correctAnswer = null;

    if (questionType === "mcq") {

        options = normaliseMcqOptions(question.options);

        if (options.some(option => !option.text)) {
            throw new Error(
                `Question ${index + 1} contains an empty option.`
            );
        }

        correctAnswer = normaliseCorrectAnswer(
            question.correctAnswer || question.correct_answer,
            options
        );
    }

    const evaluationGuidance =
        question.evaluationGuidance ||
        question.evaluation_criteria ||
        "";

    const evaluationCriteria = Array.isArray(evaluationGuidance)
        ? evaluationGuidance
        : evaluationGuidance
            ? [String(evaluationGuidance)]
            : [];

    const marks = Number(question.marks);

    return {
        question_type: questionType,
        question_text: questionText,
        options,
        correct_answer: correctAnswer,
        explanation: String(question.explanation || ""),
        concept_summary: String(
            question.conceptSummary ||
            question.concept_summary ||
            ""
        ),
        memory_trick: String(
            question.memoryTrick ||
            question.memory_trick ||
            ""
        ),
        evaluation_criteria: evaluationCriteria,
        marks: Number.isFinite(marks) && marks > 0 ? marks : 5
    };
}


// =====================================================
// CREATE RESUME-BASED INTERVIEW
//
// POST /api/resume/generate-interview
//
// 1. Receive extracted resume text.
// 2. Generate resume analysis using Gemini.
// 3. Generate personalised interview questions.
// 4. Create MySQL interview session.
// 5. Save extracted technologies.
// 6. Save generated questions.
// 7. Mark session as ready.
// =====================================================

exports.createResumeInterview = async (req, res) => {

    let connection;
    let transactionStarted = false;

    try {

        const {
            resumeText,
            interviewType,
            difficulty,
            questionCount
        } = req.body;

        // -------------------------------------------------
        // 1. VALIDATE INPUT
        // -------------------------------------------------

        if (
            typeof resumeText !== "string" ||
            resumeText.trim().length < 50
        ) {
            return res.status(400).json({
                success: false,
                message: "Please upload and extract your resume first."
            });
        }

        const cleanResumeText = resumeText.trim();

        if (cleanResumeText.length > 40000) {
            return res.status(400).json({
                success: false,
                message: "Resume text exceeds the allowed length."
            });
        }

        const cleanRound = String(
            interviewType || "mixed"
        ).toLowerCase();

        const cleanDifficulty = String(
            difficulty || "medium"
        ).toLowerCase();

        const totalQuestions = Number(questionCount || 10);

        if (!allowedRounds.includes(cleanRound)) {
            return res.status(400).json({
                success: false,
                message: "Invalid interview type."
            });
        }

        if (!allowedDifficulties.includes(cleanDifficulty)) {
            return res.status(400).json({
                success: false,
                message: "Invalid difficulty."
            });
        }

        if (
            !Number.isInteger(totalQuestions) ||
            totalQuestions < 5 ||
            totalQuestions > 20
        ) {
            return res.status(400).json({
                success: false,
                message: "Question count must be between 5 and 20."
            });
        }

        // -------------------------------------------------
        // 2. GENERATE PROFILE AND QUESTIONS USING GEMINI
        // -------------------------------------------------

        const generatedContent =
            await generateResumeInterviewContent({
                resumeText: cleanResumeText,
                interviewType: cleanRound,
                difficulty: cleanDifficulty,
                totalQuestions
            });

        if (
            !generatedContent ||
            !generatedContent.candidateProfile ||
            !Array.isArray(generatedContent.questions)
        ) {
            throw new Error(
                "Gemini returned an invalid resume interview."
            );
        }

        if (generatedContent.questions.length !== totalQuestions) {
            throw new Error(
                `Expected ${totalQuestions} questions but received ${generatedContent.questions.length}.`
            );
        }

        const candidateProfile =
            generatedContent.candidateProfile;

        // -------------------------------------------------
        // 3. PREPARE JOB ROLE AND TECHNOLOGIES
        // -------------------------------------------------

        const suggestedJobRole =
            typeof candidateProfile.suggestedJobRole === "string"
                ? candidateProfile.suggestedJobRole.trim()
                : "";

        const customRole = (
            suggestedJobRole || "Resume-Based Interview"
        ).slice(0, 150);

        const projectTechnologies = Array.isArray(
            candidateProfile.projects
        )
            ? candidateProfile.projects.flatMap(project =>
                Array.isArray(project.technologies)
                    ? project.technologies
                    : []
            )
            : [];

        const technologies = cleanStringArray([
            ...(candidateProfile.technicalSkills || []),
            ...projectTechnologies
        ]);

        // Convert Gemini questions to the existing database format.
        const questions = generatedContent.questions.map(
            normaliseQuestion
        );

        // -------------------------------------------------
        // 4. CREATE DATABASE TRANSACTION
        // -------------------------------------------------

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        // -------------------------------------------------
        // 5. CREATE INTERVIEW SESSION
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
            VALUES (?, NULL, ?, ?, ?, ?, ?, 'generating')`,
            [
                req.user.userId,
                customRole,
                "resume_based",
                cleanRound,
                cleanDifficulty,
                totalQuestions
            ]
        );

        const sessionId = sessionResult.insertId;

        // -------------------------------------------------
        // 6. SAVE RESUME TECHNOLOGIES
        // -------------------------------------------------

        for (const technology of technologies) {

            await connection.execute(
                `INSERT INTO interview_session_technologies
                (
                    session_id,
                    technology_name
                )
                VALUES (?, ?)`,
                [sessionId, technology]
            );
        }

        // -------------------------------------------------
        // 7. SAVE PERSONALISED QUESTIONS
        // -------------------------------------------------

        for (const [index, question] of questions.entries()) {

            await connection.execute(
                `INSERT INTO generated_interview_questions
                (
                    session_id,
                    question_order,
                    question_type,
                    question_text,
                    options_json,
                    correct_answer,
                    explanation,
                    concept_summary,
                    memory_trick,
                    evaluation_criteria,
                    marks
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    sessionId,
                    index + 1,
                    question.question_type,
                    question.question_text,
                    JSON.stringify(question.options),
                    question.correct_answer,
                    question.explanation,
                    question.concept_summary,
                    question.memory_trick,
                    JSON.stringify(question.evaluation_criteria),
                    question.marks
                ]
            );
        }

        // -------------------------------------------------
        // 8. MARK INTERVIEW READY
        // -------------------------------------------------

        await connection.execute(
            `UPDATE interview_sessions
             SET status = 'ready'
             WHERE session_id = ?
               AND user_id = ?`,
            [sessionId, req.user.userId]
        );

        // -------------------------------------------------
        // 9. COMMIT TRANSACTION
        // -------------------------------------------------

        await connection.commit();
        transactionStarted = false;

        // -------------------------------------------------
        // 10. RETURN RESULT
        // -------------------------------------------------

        return res.status(201).json({
            success: true,
            message: "Resume-based interview generated successfully.",
            sessionId,
            totalQuestions: questions.length,
            status: "ready",
            candidateProfile
        });

    } catch (error) {

        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error("Create resume interview error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message ||
                "Unable to generate resume-based interview."
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
};
