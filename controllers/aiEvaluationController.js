
const db = require("../config/db");

const {
    evaluateInterviewAnswer
} = require("../services/answerEvaluationService");

async function evaluateAnswer(req, res) {
    const sessionId = Number(req.params.id);
    const responseId = Number(req.params.responseId);
    const userId = req.user.userId;

    if (
        !Number.isInteger(sessionId) ||
        sessionId <= 0 ||
        !Number.isInteger(responseId) ||
        responseId <= 0
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid session or response ID."
        });
    }

    try {
        // Get response, question and session ownership
        const [rows] = await db.execute(
            `SELECT
                r.response_id,
                r.session_id,
                r.answer_text,
                r.question_id,
                q.question_type,
                q.question_text,
                q.correct_answer,
                q.explanation,
                q.concept_summary,
                q.memory_trick,
                q.evaluation_criteria,
                q.marks,
                s.difficulty,
                s.status
             FROM interview_responses r
             JOIN generated_interview_questions q
                ON q.question_id = r.question_id
                AND q.session_id = r.session_id
             JOIN interview_sessions s
                ON s.session_id = r.session_id
             WHERE r.response_id = ?
               AND r.session_id = ?
               AND s.user_id = ?`,
            [responseId, sessionId, userId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Interview response not found."
            });
        }

        const data = rows[0];

        if (!["text", "code"].includes(data.question_type)) {
            return res.status(400).json({
                success: false,
                message: "Only text and coding answers need AI evaluation."
            });
        }

        if (!data.answer_text) {
            return res.status(400).json({
                success: false,
                message: "No answer was submitted."
            });
        }

        if (data.status === "completed") {
            return res.status(409).json({
                success: false,
                message: "This interview is already completed."
            });
        }

        // Prevent duplicate evaluation
        const [existing] = await db.execute(
            `SELECT feedback_id
             FROM interview_feedback
             WHERE response_id = ?`,
            [responseId]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "This answer has already been evaluated."
            });
        }

        const evaluation = await evaluateInterviewAnswer({
            question: data.question_text,
            answer: data.answer_text,
            questionType: data.question_type,
            difficulty: data.difficulty,
            maxMarks: Number(data.marks),
            evaluationCriteria:
                typeof data.evaluation_criteria === "string"
                    ? JSON.parse(data.evaluation_criteria)
                    : data.evaluation_criteria || []
        });

        const isCorrect =
            evaluation.evaluation_result === "correct"
                ? 1
                : evaluation.evaluation_result === "incorrect"
                    ? 0
                    : null;

        // Save feedback and score
        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            await connection.execute(
                `INSERT INTO interview_feedback
                (
                    response_id,
                    evaluation_result,
                    why_wrong,
                    correct_answer_explanation,
                    concept_explanation,
                    memory_trick,
                    improvement_suggestion,
                    score
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    responseId,
                    evaluation.evaluation_result,
                    evaluation.why_wrong,
                    evaluation.correct_answer_explanation,
                    evaluation.concept_explanation,
                    evaluation.memory_trick,
                    evaluation.improvement_suggestion,
                    evaluation.score
                ]
            );

            await connection.execute(
                `UPDATE interview_responses
                 SET is_correct = ?,
                     marks_obtained = ?
                 WHERE response_id = ?`,
                [
                    isCorrect,
                    evaluation.score,
                    responseId
                ]
            );

            await connection.commit();

        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

        return res.status(200).json({
            success: true,
            message: "Answer evaluated successfully.",
            feedback: evaluation
        });

    } catch (error) {
        console.error("AI evaluation error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to evaluate the answer.",
            error: error.message
        });
    }
}

module.exports = {
    evaluateAnswer
};
