
const { ai, MODEL } = require("./geminiService");

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}


// =====================================================
// GEMINI TEMPORARY ERROR HANDLING
// =====================================================

function isTemporaryGeminiError(error) {

    const status = Number(
        error?.status ||
        error?.code ||
        error?.response?.status
    );

    if ([429, 500, 502, 503, 504].includes(status)) {
        return true;
    }

    const message = String(error?.message || "").toLowerCase();

    return (
        message.includes("503") ||
        message.includes("429") ||
        message.includes("unavailable") ||
        message.includes("high demand") ||
        message.includes("resource_exhausted")
    );
}


// =====================================================
// BUILD GEMINI PROMPT
// =====================================================

function buildPrompt({
    jobRole,
    jobDomain,
    technologies,
    interviewRound,
    difficulty,
    totalQuestions,
    customQuestions = []
}) {

    const customQuestionSection =
        customQuestions.length > 0
            ? `
STUDENT-ADDED CUSTOM QUESTIONS:

${customQuestions.map((q, i) => `${i + 1}. ${q}`).join("\n")}

CUSTOM QUESTION RULES:

1. Include every student-added question.
2. Preserve the original wording as closely as possible.
3. Do not ignore or replace custom questions.
4. Assign an appropriate topic to every custom question.
5. Provide model answers and evaluation criteria.
6. Generate remaining questions from the selected role and technologies.
`
            : "No student-added custom questions were provided.";

    return `
You are an experienced technical interviewer.

Generate exactly ${totalQuestions} interview questions.

INTERVIEW DETAILS:

Job Role: ${jobRole}
Job Domain: ${jobDomain || "Not specified"}
Technologies: ${technologies.join(", ")}
Interview Round: ${interviewRound}
Difficulty: ${difficulty}
Total Questions: ${totalQuestions}

${customQuestionSection}

============================================
QUESTION GENERATION RULES
============================================

1. Generate questions relevant to the selected job role.
2. Focus on the selected job domain.
3. Cover the selected technologies appropriately.
4. Match the requested difficulty.
5. Do not repeat questions.
6. Include all student-added custom questions.
7. Fill remaining slots with relevant AI-generated questions.

============================================
INTERVIEW ROUND RULES
============================================

Technical:
- Generate MCQ and text questions.

HR:
- Generate text questions only.

Coding:
- Generate code questions only.

Mixed:
- Include a suitable mixture of technical, HR and coding questions.

============================================
QUESTION TOPIC RULES
============================================

Every question MUST contain a topic.

Examples:

JavaScript
React
Node.js
Express.js
MySQL
MongoDB
Python
HTML
CSS
Programming
Problem Solving
Project Architecture
Authentication
Database Design
Data Structures
Algorithms
Communication
HR
Career Goals

Rules:

1. Use the actual technology or subject as the topic.
2. Use a specific topic whenever possible.
3. For project questions, use the main technology or Project Architecture.
4. For HR questions, use HR or Communication.
5. Do not use General when a specific topic is identifiable.
6. Each question must have exactly one topic.
7. The topic must not exceed 100 characters.

============================================
QUESTION FORMAT RULES
============================================

1. MCQs must contain exactly four options labelled A, B, C and D.
2. MCQ correct_answer must contain only the correct option label.
3. Text and code questions must contain a model answer in correct_answer.
4. Give a clear explanation.
5. Give a short concept summary.
6. Give a useful memory trick.
7. Text and code questions must have evaluation_criteria as an array.
8. Do not use Markdown code fences.
9. Every question must be technically accurate.
10. Use question_type values only: mcq, text, code.
11. Every question must contain a topic.
12. Marks must be a positive number.

============================================
REQUIRED JSON OUTPUT
============================================

Return ONLY valid JSON in this exact structure:

{
  "questions": [
    {
      "question_type": "mcq",
      "topic": "JavaScript",
      "question_text": "Question text",
      "options": [
        {
          "label": "A",
          "text": "Option one"
        },
        {
          "label": "B",
          "text": "Option two"
        },
        {
          "label": "C",
          "text": "Option three"
        },
        {
          "label": "D",
          "text": "Option four"
        }
      ],
      "correct_answer": "A",
      "explanation": "Explanation of the correct answer",
      "concept_summary": "Short concept explanation",
      "memory_trick": "Easy way to remember",
      "evaluation_criteria": [],
      "marks": 2
    }
  ]
}

For text and code questions:

- Use question_type "text" or "code".
- Include the appropriate topic.
- Set options to an empty array.
- Include a model answer in correct_answer.
- Include evaluation_criteria as an array of strings.

Return exactly ${totalQuestions} questions.
`;
}


// =====================================================
// VALIDATE GENERATED QUESTIONS
// =====================================================

function validateQuestions(questions, totalQuestions) {

    if (!Array.isArray(questions)) {
        throw new Error("Gemini did not return a questions array.");
    }

    if (questions.length !== totalQuestions) {
        throw new Error(
            `Expected ${totalQuestions} questions but received ${questions.length}.`
        );
    }

    const validTypes = ["mcq", "text", "code"];

    for (const [index, question] of questions.entries()) {

        const questionNumber = index + 1;

        if (!validTypes.includes(question.question_type)) {
            throw new Error(
                `Invalid question type at question ${questionNumber}.`
            );
        }

        if (
            typeof question.question_text !== "string" ||
            !question.question_text.trim()
        ) {
            throw new Error(
                `Missing question text at question ${questionNumber}.`
            );
        }

        if (
            typeof question.topic !== "string" ||
            !question.topic.trim() ||
            question.topic.trim().length > 100
        ) {
            throw new Error(
                `Invalid topic at question ${questionNumber}.`
            );
        }

        if (
            typeof question.correct_answer !== "string" ||
            !question.correct_answer.trim()
        ) {
            throw new Error(
                `Missing model answer at question ${questionNumber}.`
            );
        }

        if (!Array.isArray(question.options)) {
            throw new Error(
                `Invalid options at question ${questionNumber}.`
            );
        }

        if (!Array.isArray(question.evaluation_criteria)) {
            throw new Error(
                `Invalid evaluation criteria at question ${questionNumber}.`
            );
        }

        const marks = Number(question.marks);

        if (!Number.isFinite(marks) || marks <= 0) {
            throw new Error(
                `Invalid marks at question ${questionNumber}.`
            );
        }

        // Validate MCQ questions.
        if (question.question_type === "mcq") {

            const labels = question.options.map(
                option => option.label
            );

            const expected = ["A", "B", "C", "D"];

            if (
                JSON.stringify(labels) !== JSON.stringify(expected) ||
                !labels.includes(
                    question.correct_answer.trim().toUpperCase()
                ) ||
                question.options.some(option =>
                    typeof option.text !== "string" ||
                    !option.text.trim()
                )
            ) {
                throw new Error(
                    `Invalid MCQ options or answer at question ${questionNumber}.`
                );
            }

        } else if (question.options.length !== 0) {

            throw new Error(
                `Text/code questions must not have options. Question ${questionNumber}.`
            );

        }

        // Normalise topic.
        question.topic = question.topic.trim();

        // Normalise question text.
        question.question_text = question.question_text.trim();

        // Normalise marks.
        question.marks = marks;
    }

    return questions;
}


// =====================================================
// GENERATE WITH RETRY
// =====================================================

async function generateWithRetry(prompt) {

    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {

        try {

            console.log(
                `Gemini question generation attempt ${attempt}/${maxAttempts}`
            );

            return await ai.models.generateContent({

                model: MODEL,

                contents: prompt,

                config: {
                    responseMimeType: "application/json"
                }

            });

        } catch (error) {

            if (
                !isTemporaryGeminiError(error) ||
                attempt === maxAttempts
            ) {

                console.error(
                    "Gemini question generation failed:",
                    error.message
                );

                const finalError = new Error(
                    isTemporaryGeminiError(error)
                        ? "Gemini is temporarily overloaded. Please try again later."
                        : error.message
                );

                finalError.statusCode =
                    isTemporaryGeminiError(error) ? 503 : 500;

                throw finalError;
            }

            const waitTime = attempt * 3000;

            console.log(
                `Gemini unavailable. Retrying in ${waitTime / 1000} seconds...`
            );

            await delay(waitTime);
        }
    }
}


// =====================================================
// MAIN GENERATION FUNCTION
// =====================================================

async function generateInterviewQuestions(config) {

    const prompt = buildPrompt(config);

    const response = await generateWithRetry(prompt);

    const responseText =
        typeof response.text === "function"
            ? response.text()
            : response.text;

    if (!responseText) {
        throw new Error("Gemini returned an empty response.");
    }

    let parsed;

    try {

        parsed = JSON.parse(responseText);

    } catch (error) {

        console.error("Gemini JSON parsing error:", error);

        throw new Error("Gemini returned invalid JSON.");
    }

    return validateQuestions(
        parsed.questions,
        config.totalQuestions
    );
}


// =====================================================
// EXPORT
// =====================================================

module.exports = {
    generateInterviewQuestions
};
