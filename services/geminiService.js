
const { GoogleGenAI } = require("@google/genai");

if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing from .env");
}

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

async function testGeminiConnection() {
    const response = await ai.models.generateContent({
        model: MODEL,
        contents: 'Return this JSON: {"status":"connected","message":"Gemini is working"}',
        config: {
            responseMimeType: "application/json"
        }
    });

    if (!response.text) {
        throw new Error("Gemini returned an empty response");
    }

    return JSON.parse(response.text);
}

module.exports = {
    ai,
    MODEL,
    testGeminiConnection
};
