
const db = require("../config/db");

async function completeInterview(req, res) {
    const sessionId = Number(req.params.id);
    const userId = req.user.userId;

    if (!Number.isInteger(sessionId) || sessionId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid session ID."
        });
    }

    try {
        const [sessions] = await db.execute(
            `SELECT session_id, status
             FROM interview_sessions
             WHERE session_id = ? AND user_id = ?`,
            [sessionId, userId]
        );

        if (sessions.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Interview session not found."
            });
        }

        if (sessions[0].status === "completed") {
            return res.status(409).json({
                success: false,
                message: "Interview is already completed."
            });
        }

        const [counts] = await db.execute(
            `SELECT
                COUNT(q.question_id) AS total_questions,
                SUM(
                    CASE
                        WHEN r.response_id IS NOT NULL
                         AND (
                            q.question_type = 'mcq'
                            OR f.feedback_id IS NOT NULL
                         )
                        THEN 1
                        ELSE 0
                    END
                ) AS completed_questions
             FROM generated_interview_questions q
             LEFT JOIN interview_responses r
                ON r.question_id = q.question_id
                AND r.session_id = q.session_id
             LEFT JOIN interview_feedback f
                ON f.response_id = r.response_id
             WHERE q.session_id = ?`,
            [sessionId]
        );

        const total = Number(counts[0].total_questions);
        const completed = Number(counts[0].completed_questions || 0);

        if (total === 0 || completed !== total) {
            return res.status(400).json({
                success: false,
                message: "Answer and evaluate all questions before completing the interview.",
                totalQuestions: total,
                completedQuestions: completed
            });
        }

        const [scores] = await db.execute(
            `SELECT
                COALESCE(SUM(r.marks_obtained), 0) AS obtained_marks,
                COALESCE(SUM(q.marks), 0) AS maximum_marks
             FROM generated_interview_questions q
             LEFT JOIN interview_responses r
                ON r.question_id = q.question_id
                AND r.session_id = q.session_id
             WHERE q.session_id = ?`,
            [sessionId]
        );

        const obtainedMarks = Number(scores[0].obtained_marks);
        const maximumMarks = Number(scores[0].maximum_marks);

        const percentage = maximumMarks > 0
            ? Number(
                ((obtainedMarks / maximumMarks) * 100).toFixed(2)
            )
            : 0;

        await db.execute(
            `UPDATE interview_sessions
             SET status = 'completed'
             WHERE session_id = ? AND user_id = ?`,
            [sessionId, userId]
        );

        return res.status(200).json({
            success: true,
            message: "Interview completed successfully.",
            result: {
                sessionId,
                totalQuestions: total,
                obtainedMarks,
                maximumMarks,
                percentage
            }
        });

    } catch (error) {
        console.error("Interview completion error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to complete interview.",
            error: error.message
        });
    }
}

module.exports = {
    completeInterview
};
