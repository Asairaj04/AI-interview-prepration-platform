
const db = require("../config/db");

const { ai, MODEL } = require("../services/geminiService");


// =====================================================
// CONFIGURATION
// =====================================================

const ALLOWED_PERIODS = ["all", "30", "90"];


// =====================================================
// HELPER 1: DATE FILTER
// =====================================================

function getPeriodCondition(period) {

    if (period === "30") {
        return "AND COALESCE(s.completed_at, s.created_at) >= DATE_SUB(NOW(), INTERVAL 30 DAY)";
    }

    if (period === "90") {
        return "AND COALESCE(s.completed_at, s.created_at) >= DATE_SUB(NOW(), INTERVAL 90 DAY)";
    }

    return "";
}


// =====================================================
// HELPER 2: NUMBER CONVERSION
// =====================================================

function safeNumber(value, digits = 2) {

    const number = Number(value);

    if (!Number.isFinite(number)) {
        return 0;
    }

    return Number(number.toFixed(digits));
}


// =====================================================
// HELPER 3: FALLBACK RECOMMENDATIONS
// Used when Gemini is unavailable.
// =====================================================

function buildFallbackRecommendations({
    topicPerformance,
    questionTypePerformance,
    scoreTrend
}) {

    const recommendations = [];

    const weakTopics = [...topicPerformance]
        .filter(item => Number(item.averageScore) < 60)
        .sort((a, b) =>
            Number(a.averageScore) - Number(b.averageScore)
        );

    weakTopics.slice(0, 3).forEach(item => {

        recommendations.push(
            `Practise ${item.topic} regularly. Your current average is ${item.averageScore}%. Review the concepts and attempt more questions on this topic.`
        );

    });

    const weakQuestionTypes = [...questionTypePerformance]
        .filter(item => Number(item.averageScore) < 60)
        .sort((a, b) =>
            Number(a.averageScore) - Number(b.averageScore)
        );

    weakQuestionTypes.forEach(item => {

        recommendations.push(
            `Improve your ${item.type.toLowerCase()} performance. Your current average is ${item.averageScore}%. Review previous answers and practise similar questions.`
        );

    });

    if (scoreTrend.length >= 2) {

        const previous = Number(scoreTrend[scoreTrend.length - 2].score);
        const latest = Number(scoreTrend[scoreTrend.length - 1].score);

        if (latest < previous) {

            recommendations.push(
                "Your latest interview score is lower than your previous score. Review the feedback from your recent interview and practise the topics where marks were lost."
            );

        } else if (latest > previous) {

            recommendations.push(
                "Your latest interview score has improved. Continue practising consistently and focus on maintaining your performance across all topics."
            );

        }

    }

    if (recommendations.length === 0) {

        recommendations.push(
            "Continue practising across different interview topics to build consistent performance."
        );

        recommendations.push(
            "Review your previous interview feedback and use it to prepare for your next interview."
        );

    }

    return recommendations.slice(0, 5);
}


// =====================================================
// HELPER 4: AI PERSONALIZED RECOMMENDATIONS
// Uses only aggregated performance statistics.
// =====================================================

async function generateAIRecommendations({
    overview,
    topicPerformance,
    questionTypePerformance,
    scoreTrend
}) {

    const fallbackRecommendations = buildFallbackRecommendations({
        topicPerformance,
        questionTypePerformance,
        scoreTrend
    });

    if (
        !topicPerformance.length &&
        !questionTypePerformance.length
    ) {
        return [];
    }

    const performanceData = {
        averageScore: overview.averageScore,
        completedInterviews: overview.completedInterviews,
        totalAnswers: overview.totalAnswers,
        topics: topicPerformance.slice(0, 10),
        questionTypes: questionTypePerformance,
        recentScores: scoreTrend.slice(-10)
    };

    const prompt = `
You are an interview preparation coach.

Analyse the following anonymised interview performance statistics.

Do not invent scores or claim that a candidate has a skill
that is not demonstrated by the supplied statistics.

PERFORMANCE DATA:

${JSON.stringify(performanceData, null, 2)}

TASK:

Generate between 3 and 5 practical improvement recommendations.

Recommendations should:
1. Prioritise the topics with lower performance.
2. Address weak question types such as MCQ, written or coding.
3. Consider recent score trends.
4. Suggest specific practice activities.
5. Mention strengths when appropriate.
6. Avoid generic motivational statements.
7. Never invent information.

Return only valid JSON:

{
  "recommendations": [
    "Recommendation one",
    "Recommendation two",
    "Recommendation three"
  ]
}
`;

    try {

        const response = await ai.models.generateContent({

            model: MODEL,

            contents: prompt,

            config: {
                responseMimeType: "application/json",
                temperature: 0.3
            }

        });

        const responseText =
            typeof response.text === "function"
                ? response.text()
                : response.text;

        if (!responseText) {
            return fallbackRecommendations;
        }

        const cleanedText = responseText
            .trim()
            .replace(/^```json\s*/i, "")
            .replace(/^```\s*/, "")
            .replace(/\s*```$/, "");

        const parsed = JSON.parse(cleanedText);

        if (
            !parsed ||
            !Array.isArray(parsed.recommendations)
        ) {
            return fallbackRecommendations;
        }

        const recommendations = parsed.recommendations
            .filter(item =>
                typeof item === "string" &&
                item.trim().length > 0
            )
            .map(item => item.trim().slice(0, 1000))
            .slice(0, 5);

        return recommendations.length
            ? recommendations
            : fallbackRecommendations;

    } catch (error) {

        // Analytics should still work even if Gemini is unavailable.
        console.warn(
            "AI recommendations unavailable. Using fallback suggestions:",
            error.message
        );

        return fallbackRecommendations;
    }
}


// =====================================================
// MAIN ANALYTICS API
//
// GET /api/analytics/performance?period=all
//
// Calculates:
// 1. Overall performance
// 2. Historical score trend
// 3. Topic-wise performance
// 4. Question-type performance
// 5. Strengths
// 6. Improvement areas
// 7. AI recommendations
// =====================================================

exports.getPerformanceAnalytics = async (req, res) => {

    try {

        // -------------------------------------------------
        // 1. VERIFY USER
        // -------------------------------------------------

        const userId = Number(req.user?.userId);

        if (!Number.isInteger(userId) || userId <= 0) {

            return res.status(401).json({
                success: false,
                message: "Authenticated user not found."
            });

        }

        // -------------------------------------------------
        // 2. VALIDATE PERIOD
        // -------------------------------------------------

        const period = String(
            req.query.period || "all"
        ).trim();

        if (!ALLOWED_PERIODS.includes(period)) {

            return res.status(400).json({
                success: false,
                message: "Invalid analytics period. Use all, 30 or 90."
            });

        }

        const periodCondition = getPeriodCondition(period);

        // -------------------------------------------------
        // 3. OVERALL PERFORMANCE
        //
        // Only completed interviews are included.
        // Average score is calculated per interview and
        // then averaged across completed interviews.
        // -------------------------------------------------

        const [overviewRows] = await db.execute(

            `SELECT
                COUNT(*) AS completed_interviews,

                COALESCE(
                    SUM(session_stats.total_answers),
                    0
                ) AS total_answers,

                ROUND(
                    AVG(session_stats.score_percentage),
                    2
                ) AS average_score

             FROM (
                SELECT
                    s.session_id,

                    COUNT(DISTINCT r.response_id) AS total_answers,

                    CASE
                        WHEN COALESCE(SUM(q.marks), 0) > 0
                        THEN ROUND(
                            COALESCE(SUM(r.marks_obtained), 0)
                            * 100.0 / SUM(q.marks),
                            2
                        )
                        ELSE NULL
                    END AS score_percentage

                FROM interview_sessions s

                LEFT JOIN generated_interview_questions q
                    ON q.session_id = s.session_id

                LEFT JOIN interview_responses r
                    ON r.session_id = q.session_id
                    AND r.question_id = q.question_id

                WHERE s.user_id = ?
                  AND s.status = 'completed'
                  ${periodCondition}

                GROUP BY s.session_id

             ) AS session_stats`,

            [userId]

        );

        const overviewRow = overviewRows[0] || {};

        const overview = {

            averageScore:
                overviewRow.average_score === null ||
                overviewRow.average_score === undefined
                    ? null
                    : safeNumber(overviewRow.average_score),

            completedInterviews:
                Number(overviewRow.completed_interviews) || 0,

            totalAnswers:
                Number(overviewRow.total_answers) || 0,

            strongestTopic: null

        };


        // -------------------------------------------------
        // 4. HISTORICAL SCORE TREND
        // -------------------------------------------------

        const [trendRows] = await db.execute(

            `SELECT

                s.session_id,

                COALESCE(
                    NULLIF(s.custom_role, ''),
                    jr.role_name,
                    'Interview'
                ) AS job_role,

                DATE_FORMAT(
                    COALESCE(s.completed_at, s.created_at),
                    '%Y-%m-%d'
                ) AS interview_date,

                DATE_FORMAT(
                    COALESCE(s.completed_at, s.created_at),
                    '%d %b %Y'
                ) AS date_label,

                ROUND(
                    COALESCE(SUM(r.marks_obtained), 0)
                    * 100.0 /
                    NULLIF(SUM(q.marks), 0),
                    2
                ) AS score

             FROM interview_sessions s

             LEFT JOIN job_roles jr
                ON jr.job_role_id = s.job_role_id

             INNER JOIN generated_interview_questions q
                ON q.session_id = s.session_id

             INNER JOIN interview_responses r
                ON r.session_id = q.session_id
                AND r.question_id = q.question_id

             WHERE s.user_id = ?
               AND s.status = 'completed'
               ${periodCondition}

             GROUP BY
                s.session_id,
                s.custom_role,
                jr.role_name,
                s.completed_at,
                s.created_at

             ORDER BY
                COALESCE(s.completed_at, s.created_at) ASC

             LIMIT 30`,

            [userId]

        );

        const scoreTrend = trendRows.map(row => ({

            sessionId: Number(row.session_id),

            jobRole: row.job_role,

            date: row.interview_date,

            label: row.date_label,

            score: safeNumber(row.score)

        }));


        // -------------------------------------------------
        // 5. TOPIC-WISE PERFORMANCE
        //
        // Uses the topic saved in generated questions.
        // Only evaluated/completed interview answers
        // are included.
        // -------------------------------------------------

        const [topicRows] = await db.execute(

            `SELECT

                COALESCE(
                    NULLIF(TRIM(q.topic), ''),
                    'General'
                ) AS topic,

                COUNT(r.response_id) AS attempts,

                COUNT(DISTINCT s.session_id) AS interviews,

                ROUND(
                    COALESCE(SUM(r.marks_obtained), 0)
                    * 100.0 /
                    NULLIF(SUM(q.marks), 0),
                    2
                ) AS average_score,

                ROUND(
                    COALESCE(SUM(r.marks_obtained), 0),
                    2
                ) AS obtained_marks,

                ROUND(
                    COALESCE(SUM(q.marks), 0),
                    2
                ) AS maximum_marks

             FROM interview_sessions s

             INNER JOIN generated_interview_questions q
                ON q.session_id = s.session_id

             INNER JOIN interview_responses r
                ON r.session_id = q.session_id
                AND r.question_id = q.question_id

             WHERE s.user_id = ?
               AND s.status = 'completed'
               ${periodCondition}

             GROUP BY
                COALESCE(
                    NULLIF(TRIM(q.topic), ''),
                    'General'
                )

             HAVING SUM(q.marks) > 0

             ORDER BY
                average_score DESC,
                attempts DESC`,

            [userId]

        );

        const topicPerformance = topicRows.map(row => ({

            topic: row.topic,

            attempts: Number(row.attempts) || 0,

            interviews: Number(row.interviews) || 0,

            averageScore: safeNumber(row.average_score),

            obtainedMarks: safeNumber(row.obtained_marks),

            maximumMarks: safeNumber(row.maximum_marks)

        }));


        // -------------------------------------------------
        // 6. QUESTION-TYPE PERFORMANCE
        //
        // MCQ, written and coding.
        // -------------------------------------------------

        const [questionTypeRows] = await db.execute(

            `SELECT

                q.question_type,

                COUNT(r.response_id) AS attempts,

                ROUND(
                    COALESCE(SUM(r.marks_obtained), 0)
                    * 100.0 /
                    NULLIF(SUM(q.marks), 0),
                    2
                ) AS average_score,

                ROUND(
                    COALESCE(SUM(r.marks_obtained), 0),
                    2
                ) AS obtained_marks,

                ROUND(
                    COALESCE(SUM(q.marks), 0),
                    2
                ) AS maximum_marks

             FROM interview_sessions s

             INNER JOIN generated_interview_questions q
                ON q.session_id = s.session_id

             INNER JOIN interview_responses r
                ON r.session_id = q.session_id
                AND r.question_id = q.question_id

             WHERE s.user_id = ?
               AND s.status = 'completed'
               ${periodCondition}

             GROUP BY q.question_type

             HAVING SUM(q.marks) > 0

             ORDER BY average_score DESC`,

            [userId]

        );

        const questionTypeLabels = {

            mcq: "MCQ",

            text: "Written",

            code: "Coding"

        };

        const questionTypePerformance = questionTypeRows.map(row => ({

            type:
                questionTypeLabels[row.question_type] ||
                row.question_type,

            attempts: Number(row.attempts) || 0,

            averageScore: safeNumber(row.average_score),

            obtainedMarks: safeNumber(row.obtained_marks),

            maximumMarks: safeNumber(row.maximum_marks)

        }));


        // -------------------------------------------------
        // 7. FIND STRONGEST TOPIC
        // -------------------------------------------------

        const strongestTopic = topicPerformance
            .filter(item => item.attempts > 0)
            .sort((a, b) =>
                b.averageScore - a.averageScore
            )[0];

        overview.strongestTopic =
            strongestTopic
                ? strongestTopic.topic
                : null;


        // -------------------------------------------------
        // 8. FIND STRENGTHS
        // -------------------------------------------------

        const strengths = topicPerformance

            .filter(item => item.averageScore >= 75)

            .sort((a, b) =>
                b.averageScore - a.averageScore
            )

            .slice(0, 5)

            .map(item => ({

                topic: item.topic,

                score: item.averageScore,

                description:
                    `You scored ${item.averageScore}% across ${item.attempts} evaluated questions.`

            }));


        // -------------------------------------------------
        // 9. FIND IMPROVEMENT AREAS
        // -------------------------------------------------

        const improvements = topicPerformance

            .filter(item => item.averageScore < 60)

            .sort((a, b) =>
                a.averageScore - b.averageScore
            )

            .slice(0, 5)

            .map(item => ({

                topic: item.topic,

                score: item.averageScore,

                description:
                    `Your current score is ${item.averageScore}% across ${item.attempts} evaluated questions. More practice is recommended.`

            }));


        // -------------------------------------------------
        // 10. GENERATE PERSONALIZED RECOMMENDATIONS
        //
        // Gemini failure does not fail analytics.
        // Fallback suggestions use actual score statistics.
        // -------------------------------------------------

        const recommendations = overview.completedInterviews > 0

            ? await generateAIRecommendations({

                overview,

                topicPerformance,

                questionTypePerformance,

                scoreTrend

            })

            : [];


        // -------------------------------------------------
        // 11. RETURN COMPLETE ANALYTICS RESPONSE
        // -------------------------------------------------

        return res.status(200).json({

            success: true,

            message: "Performance analytics retrieved successfully.",

            period,

            overview,

            scoreTrend,

            topicPerformance,

            questionTypePerformance,

            strengths,

            improvements,

            recommendations

        });

    } catch (error) {

        console.error(
            "Performance analytics error:",
            error
        );

        return res.status(500).json({

            success: false,

            message: "Unable to retrieve performance analytics."

        });

    }
};
