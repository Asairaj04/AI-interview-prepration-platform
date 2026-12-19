
require("dotenv").config();

const {
    generateInterviewQuestions
} = require("../services/interviewGenerationService");

async function testQuestionGeneration() {
    try {
        console.log("Generating AI interview questions...");

        const questions = await generateInterviewQuestions({
            jobRole: "Full Stack Developer",
            technologies: [
                "React.js",
                "Node.js",
                "Express.js",
                "MySQL"
            ],
            interviewRound: "technical",
            difficulty: "medium",
            totalQuestions: 5
        });

        console.log("\nQuestions generated successfully!");
        console.log("Total questions:", questions.length);

        questions.forEach((question, index) => {
            console.log(`\nQuestion ${index + 1}`);
            console.log("Type:", question.question_type);
            console.log("Question:", question.question_text);
            console.log("Options:", question.options);
            console.log("Correct answer:", question.correct_answer);
        });

    } catch (error) {
        console.error("Question generation failed:");
        console.error(error.message);
    }
}

testQuestionGeneration();
