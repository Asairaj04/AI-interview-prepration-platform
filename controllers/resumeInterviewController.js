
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

const allowedQuestionTypes = [
    "mcq",
    "text",
    "code"
];

const MAX_RESUME_LENGTH = 40000;
const MAX_QUESTIONS = 20;


// =====================================================
// HELPER 1: CLEAN STRING ARRAY
// =====================================================

function cleanStringArray(values, limit = 30) {

    if (!Array.isArray(values)) {
        return [];
    }

    const cleaned = values
        .filter(value => typeof value === "string")
        .map(value => value.trim())
        .filter(value =>
            value.length > 0 &&
            value.length <= 100
        );

    return [
        ...new Set(cleaned)
    ].slice(0, limit);
}


// =====================================================
// HELPER 2: NORMALISE MCQ OPTIONS
// =====================================================

function normaliseMcqOptions(options, questionNumber) {

    if (!Array.isArray(options) || options.length !== 4) {

        throw new Error(
            `Question ${questionNumber}: MCQ must contain exactly four options.`
        );

    }

    const labels = ["A", "B", "C", "D"];

    const normalisedOptions = options.map((option, index) => {

        if (typeof option === "string") {

            return {
                label: labels[index],
                text: option.trim()
            };

        }

        if (!option || typeof option !== "object") {

            throw new Error(
                `Question ${questionNumber}: Invalid MCQ option.`
            );

        }

        return {
            label: labels[index],
            text: String(
                option.text ||
                option.value ||
                option.label ||
                ""
            ).trim()
        };

    });

    if (normalisedOptions.some(option => !option.text)) {

        throw new Error(
            `Question ${questionNumber}: MCQ contains an empty option.`
        );

    }

    return normalisedOptions;
}


// =====================================================
// HELPER 3: NORMALISE MCQ CORRECT ANSWER
// =====================================================

function normaliseCorrectAnswer(answer, options, questionNumber) {

    if (
        typeof answer !== "string" ||
        !answer.trim()
    ) {

        throw new Error(
            `Question ${questionNumber}: MCQ correct answer is missing.`
        );

    }

    const value = answer.trim();

    const matchingOption = options.find(option => {

        return (
            option.label.toUpperCase() === value.toUpperCase() ||
            option.text.toLowerCase() === value.toLowerCase()
        );

    });

    if (!matchingOption) {

        throw new Error(
            `Question ${questionNumber}: Correct answer does not match any option.`
        );

    }

    return matchingOption.label;
}


// =====================================================
// HELPER 4: NORMALISE EVALUATION CRITERIA
// =====================================================

function normaliseEvaluationCriteria(value) {

    if (Array.isArray(value)) {

        return value
            .filter(item => typeof item === "string")
            .map(item => item.trim())
            .filter(Boolean);

    }

    if (typeof value === "string" && value.trim()) {
        return [value.trim()];
    }

    return [];
}


// =====================================================
// HELPER 5: NORMALISE GENERATED QUESTION
// =====================================================

function normaliseQuestion(question, index) {

    const questionNumber = index + 1;

    if (!question || typeof question !== "object") {

        throw new Error(
            `Invalid generated question ${questionNumber}.`
        );

    }

    // Support both Gemini response naming formats.
    const questionType = String(
        question.type ||
        question.question_type ||
        ""
    ).trim().toLowerCase();

    const questionText = String(
        question.question ||
        question.question_text ||
        ""
    ).trim();

    // -------------------------------------------------
    // VALIDATE QUESTION TYPE
    // -------------------------------------------------

    if (!allowedQuestionTypes.includes(questionType)) {

        throw new Error(
            `Question ${questionNumber}: Invalid question type.`
        );

    }

    if (!questionText) {

        throw new Error(
            `Question ${questionNumber}: Question text is empty.`
        );

    }

    // -------------------------------------------------
    // TOPIC
    // -------------------------------------------------

    const rawTopic =
        question.topic ||
        question.technology ||
        "General";

    const topic = String(rawTopic).trim().slice(0, 100) || "General";

    // -------------------------------------------------
    // OPTIONS AND ANSWERS
    // -------------------------------------------------

    let options = [];
    let correctAnswer = null;

    const rawCorrectAnswer =
        question.correctAnswer ||
        question.correct_answer ||
        question.modelAnswer ||
        question.model_answer ||
        null;

    if (questionType === "mcq") {

        options = normaliseMcqOptions(
            question.options,
            questionNumber
        );

        correctAnswer = normaliseCorrectAnswer(
            String(rawCorrectAnswer || ""),
            options,
            questionNumber
        );

    } else {

        // Keep the model answer where available.
        // The existing answer evaluation system can use it.
        options = [];

        correctAnswer =
            rawCorrectAnswer === null ||
            rawCorrectAnswer === undefined
                ? null
                : String(rawCorrectAnswer).trim() || null;

    }

    // -------------------------------------------------
    // EVALUATION CRITERIA
    // -------------------------------------------------

    const evaluationCriteria = normaliseEvaluationCriteria(
        question.evaluationGuidance ||
        question.evaluation_criteria
    );

    // -------------------------------------------------
    // MARKS
    // -------------------------------------------------

    const requestedMarks = Number(question.marks);

    const marks =
        Number.isFinite(requestedMarks) &&
        requestedMarks > 0 &&
        requestedMarks <= 100
            ? requestedMarks
            : 5;

    // -------------------------------------------------
    // FINAL QUESTION
    // -------------------------------------------------

    return {

        question_type: questionType,

        topic,

        question_text: questionText,

        options,

        correct_answer: correctAnswer,

        explanation: String(
            question.explanation || ""
        ).trim(),

        concept_summary: String(
            question.conceptSummary ||
            question.concept_summary ||
            ""
        ).trim(),

        memory_trick: String(
            question.memoryTrick ||
            question.memory_trick ||
            ""
        ).trim(),

        evaluation_criteria: evaluationCriteria,

        marks

    };
}


// =====================================================
// HELPER 6: VALIDATE CANDIDATE PROFILE
// =====================================================

function normaliseCandidateProfile(profile) {

    if (!profile || typeof profile !== "object") {
        throw new Error("Gemini returned an invalid candidate profile.");
    }

    const projects = Array.isArray(profile.projects)
        ? profile.projects
        : [];

    const technicalSkills = cleanStringArray(
        profile.technicalSkills,
        30
    );

    const education = Array.isArray(profile.education)
        ? profile.education
        : [];

    const experience = Array.isArray(profile.experience)
        ? profile.experience
        : [];

    const certifications = Array.isArray(profile.certifications)
        ? profile.certifications
        : [];

    return {

        candidateName: String(
            profile.candidateName || ""
        ).trim(),

        suggestedJobRole: String(
            profile.suggestedJobRole || ""
        ).trim(),

        professionalSummary: String(
            profile.professionalSummary || ""
        ).trim(),

        technicalSkills,

        education,

        projects,

        experience,

        certifications

    };
}


// =====================================================
// CREATE RESUME-BASED INTERVIEW
//
// POST /api/resume/generate-interview
//
// 1. Validate extracted resume text.
// 2. Generate candidate profile using Gemini.
// 3. Generate personalised interview questions.
// 4. Validate generated questions.
// 5. Create interview session.
// 6. Save resume technologies.
// 7. Save questions with topics.
// 8. Mark session as ready.
// 9. Return session ID.
// =====================================================

exports.createResumeInterview = async (req, res) => {

    let connection;
    let transactionStarted = false;

    try {

        // =================================================
        // 1. GET AUTHENTICATED USER
        // =================================================

        const userId = Number(req.user?.userId);

        if (!Number.isInteger(userId) || userId <= 0) {

            return res.status(401).json({
                success: false,
                message: "Authenticated user information is missing."
            });

        }

        // =================================================
        // 2. READ REQUEST BODY
        // =================================================

        const {
            resumeText,
            interviewType,
            difficulty,
            questionCount
        } = req.body || {};

        // =================================================
        // 3. VALIDATE RESUME
        // =================================================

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

        if (cleanResumeText.length > MAX_RESUME_LENGTH) {

            return res.status(400).json({
                success: false,
                message: "Resume text cannot exceed 40000 characters."
            });

        }

        // =================================================
        // 4. VALIDATE INTERVIEW CONFIGURATION
        // =================================================

        const cleanRound = String(
            interviewType || "mixed"
        ).trim().toLowerCase();

        const cleanDifficulty = String(
            difficulty || "medium"
        ).trim().toLowerCase();

        const totalQuestions = Number(
            questionCount || 10
        );

        if (!allowedRounds.includes(cleanRound)) {

            return res.status(400).json({
                success: false,
                message: "Invalid interview type."
            });

        }

        if (!allowedDifficulties.includes(cleanDifficulty)) {

            return res.status(400).json({
                success: false,
                message: "Invalid difficulty level."
            });

        }

        if (
            !Number.isInteger(totalQuestions) ||
            totalQuestions < 5 ||
            totalQuestions > MAX_QUESTIONS
        ) {

            return res.status(400).json({
                success: false,
                message: "Question count must be between 5 and 20."
            });

        }

        // =================================================
        // 5. GENERATE RESUME ANALYSIS AND QUESTIONS
        // =================================================

        console.log(
            `Generating resume interview for user ${userId}`
        );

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
                "Gemini returned an invalid resume interview structure."
            );

        }

        if (generatedContent.questions.length !== totalQuestions) {

            throw new Error(
                `Expected ${totalQuestions} questions, but received ${generatedContent.questions.length}.`
            );

        }

        // =================================================
        // 6. NORMALISE CANDIDATE PROFILE
        // =================================================

        const candidateProfile = normaliseCandidateProfile(
            generatedContent.candidateProfile
        );

        const customRole = (
            candidateProfile.suggestedJobRole ||
            "Resume-Based Interview"
        ).slice(0, 150);

        // =================================================
        // 7. EXTRACT TECHNOLOGIES
        // =================================================

        const projectTechnologies = candidateProfile.projects
            .filter(project =>
                project && typeof project === "object"
            )
            .flatMap(project =>
                Array.isArray(project.technologies)
                    ? project.technologies
                    : []
            );

        const technologies = cleanStringArray([

            ...candidateProfile.technicalSkills,

            ...projectTechnologies

        ]);

        // =================================================
        // 8. NORMALISE QUESTIONS
        // =================================================

        const questions = generatedContent.questions.map(
            (question, index) =>
                normaliseQuestion(question, index)
        );

        if (questions.length === 0) {

            throw new Error(
                "No valid interview questions were generated."
            );

        }

        // =================================================
        // 9. CHECK DATABASE CONNECTION
        // =================================================

        connection = await db.getConnection();

        // =================================================
        // 10. START TRANSACTION
        // =================================================

        await connection.beginTransaction();

        transactionStarted = true;

        // =================================================
        // 11. CREATE INTERVIEW SESSION
        // =================================================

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
                userId,
                customRole,
                "resume_based",
                cleanRound,
                cleanDifficulty,
                totalQuestions
            ]

        );

        const sessionId = sessionResult.insertId;

        // =================================================
        // 12. SAVE RESUME TECHNOLOGIES
        // =================================================

        for (const technology of technologies) {

            await connection.execute(

                `INSERT INTO interview_session_technologies
                (
                    session_id,
                    technology_name
                )
                VALUES (?, ?)`,

                [
                    sessionId,
                    technology
                ]

            );

        }

        // =================================================
        // 13. SAVE GENERATED QUESTIONS
        // =================================================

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

                    question.topic,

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

        // =================================================
        // 14. CHANGE SESSION STATUS TO READY
        // =================================================

        await connection.execute(

            `UPDATE interview_sessions
             SET status = 'ready'
             WHERE session_id = ?
               AND user_id = ?`,

            [
                sessionId,
                userId
            ]

        );

        // =================================================
        // 15. COMMIT DATABASE TRANSACTION
        // =================================================

        await connection.commit();

        transactionStarted = false;

        console.log(
            `Resume interview ${sessionId} created successfully with ${questions.length} questions.`
        );

        // =================================================
        // 16. RETURN SUCCESS RESPONSE
        // =================================================

        return res.status(201).json({

            success: true,

            message: "Resume-based interview generated and saved successfully.",

            sessionId,

            totalQuestions: questions.length,

            technologies,

            status: "ready",

            candidateProfile

        });

    } catch (error) {

        // =================================================
        // 17. ROLLBACK ON FAILURE
        // =================================================

        if (connection && transactionStarted) {

            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    "Resume interview rollback error:",
                    rollbackError
                );
            }

        }

        console.error(
            "Create resume interview error:",
            error
        );

        // Preserve temporary Gemini service errors.
        const statusCode = Number(error.statusCode) || 500;

        return res.status(
            statusCode >= 400 && statusCode <= 599
                ? statusCode
                : 500
        ).json({

            success: false,

            message: error.message ||
                "Unable to generate resume-based interview."

        });

    } finally {

        // =================================================
        // 18. RELEASE CONNECTION
        // =================================================

        if (connection) {
            connection.release();
        }

    }

};
