
const { ai, MODEL } = require("./geminiService");

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function isTemporaryGeminiError(error) {
    const status = Number(error.status || error.code);

    if ([429, 500, 502, 503, 504].includes(status)) {
        return true;
    }

    const message = String(error.message || "").toLowerCase();

    return (
        message.includes("503") ||
        message.includes("429") ||
        message.includes("unavailable") ||
        message.includes("high demand") ||
        message.includes("resource_exhausted")
    );
}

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

IMPORTANT CUSTOM QUESTION RULES:
1. Include every student-added question in the generated interview.
2. Preserve the original question wording as closely as possible.
3. Do not ignore or replace student-added questions.
4. Generate suitable model answers, explanations and evaluation criteria.
5. Generate the remaining questions from the selected role and technologies.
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

QUESTION RULES:

1. Generate questions relevant to the selected job role.
2. Focus on the selected job domain.
3. Cover the selected technologies appropriately.
4. Match the requested difficulty.
5. Do not repeat questions.
6. Include all student-added custom questions.
7. Fill remaining question slots with relevant AI-generated questions.

INTERVIEW ROUND RULES:

Technical round:
- Generate MCQ and text questions.

HR round:
- Generate text questions only.

Coding round:
- Generate code questions only.

Mixed round:
- Include a suitable mixture of technical, HR and coding questions.

QUESTION FORMAT RULES:

1. MCQ questions must have exactly four options labelled A, B, C and D.
2. For MCQ, correct_answer must contain only the correct option label.
3. For text and code questions, correct_answer must contain a model answer.
4. Give a clear explanation.
5. Give a short concept summary.
6. Give a useful memory trick.
7. For text and code questions, provide evaluation criteria as an array of strings.
8. Do not include Markdown code fences.
9. Every question must be relevant and technically accurate.
10. Use question_type values only: mcq, text, code.

Return ONLY valid JSON in this exact format:

{
  "questions": [
    {
      "question_type": "mcq",
      "question_text": "Question text",
      "options": [
        {"label": "A", "text": "Option one"},
        {"label": "B", "text": "Option two"},
        {"label": "C", "text": "Option three"},
        {"label": "D", "text": "Option four"}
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
- Set options to an empty array.
- Include a model answer in correct_answer.
- Include evaluation_criteria as an array of strings.

Return exactly ${totalQuestions} questions.
`;
}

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
        if (!validTypes.includes(question.question_type)) {
            throw new Error(
                `Invalid question type at question ${index + 1}.`
            );
        }

        if (
            typeof question.question_text !== "string" ||
            !question.question_text.trim() ||
            typeof question.correct_answer !== "string" ||
            !question.correct_answer.trim()
        ) {
            throw new Error(
                `Missing question or answer at question ${index + 1}.`
            );
        }

        if (!Array.isArray(question.options)) {
            throw new Error(
                `Invalid options at question ${index + 1}.`
            );
        }

        if (!Array.isArray(question.evaluation_criteria)) {
            throw new Error(
                `Invalid evaluation criteria at question ${index + 1}.`
            );
        }

        if (question.question_type === "mcq") {
            const labels = question.options.map(
                option => option.label
            );

            const expected = ["A", "B", "C", "D"];

            if (
                JSON.stringify(labels) !== JSON.stringify(expected) ||
                !labels.includes(
                    String(question.correct_answer).trim().toUpperCase()
                ) ||
                question.options.some(
                    option => typeof option.text !== "string" || !option.text.trim()
                )
            ) {
                throw new Error(
                    `Invalid MCQ options or answer at question ${index + 1}.`
                );
            }
        } else if (question.options.length !== 0) {
            throw new Error(
                "Text/code questions must not have options."
            );
        }
    }

    return questions;
}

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

                throw new Error(
                    isTemporaryGeminiError(error)
                        ? "Gemini is temporarily overloaded. Please try generating questions again later."
                        : error.message
                );
            }

            const waitTime = attempt * 3000;

            console.log(
                `Gemini unavailable. Retrying in ${waitTime / 1000} seconds...`
            );

            await delay(waitTime);
        }
    }
}

async function generateInterviewQuestions(config) {
    const prompt = buildPrompt(config);

    const response = await generateWithRetry(prompt);

    if (!response.text) {
        throw new Error("Gemini returned an empty response.");
    }

    let parsed;

    try {
        parsed = JSON.parse(response.text);
    } catch {
        throw new Error("Gemini returned invalid JSON.");
    }

    return validateQuestions(
        parsed.questions,
        config.totalQuestions
    );
}

module.exports = {
    generateInterviewQuestions
};
