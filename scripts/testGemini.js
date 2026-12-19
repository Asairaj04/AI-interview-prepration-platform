
require("dotenv").config();

const {
    testGeminiConnection,
    MODEL
} = require("../services/geminiService");

async function runTest() {
    try {
        console.log("Testing Gemini connection...");
        console.log("Model:", MODEL);

        const result = await testGeminiConnection();

        console.log("Gemini connected successfully!");
        console.log(result);

    } catch (error) {
        console.error("Gemini connection failed.");
        console.error("Error name:", error.name);
        console.error("Error message:", error.message);
        console.error("Cause:", error.cause);
    }
}

runTest();
