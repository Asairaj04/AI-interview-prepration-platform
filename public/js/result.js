
document.addEventListener("DOMContentLoaded", () => {

    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("sessionId");

    const loadingArea = document.getElementById("loadingArea");
    const errorArea = document.getElementById("errorArea");
    const resultContent = document.getElementById("resultContent");

    function showError(message) {

        loadingArea.classList.add("d-none");
        resultContent.classList.add("d-none");
        errorArea.classList.remove("d-none");

        document.getElementById("errorMessage").textContent =
            message;
    }

    function displayResult(result) {

        const totalQuestions =
            Number(result.totalQuestions) || 0;

        const attemptedQuestions =
            Number(result.attemptedQuestions) || 0;

        const correctAnswers =
            Number(result.correctAnswers) || 0;

        const maximumMarks =
            Number(result.maximumMarks) || 0;

        const obtainedMarks =
            Number(result.obtainedMarks) || 0;

        const percentage =
            Number(result.percentage) || 0;

        const accuracy = attemptedQuestions > 0
            ? (correctAnswers / attemptedQuestions) * 100
            : 0;

        document.getElementById("percentageValue").textContent =
            percentage.toFixed(2) + "%";

        document.getElementById("totalQuestions").textContent =
            totalQuestions;

        document.getElementById("attemptedQuestions").textContent =
            attemptedQuestions;

        document.getElementById("correctAnswers").textContent =
            correctAnswers;

        document.getElementById("accuracyValue").textContent =
            accuracy.toFixed(2) + "%";

        document.getElementById("obtainedMarks").textContent =
            obtainedMarks.toFixed(2);

        document.getElementById("maximumMarks").textContent =
            maximumMarks.toFixed(2);

        const progress =
            document.getElementById("scoreProgress");

        progress.style.width =
            Math.min(100, Math.max(0, percentage)) + "%";

        progress.setAttribute(
            "aria-valuenow",
            percentage.toFixed(2)
        );

        const title =
            document.getElementById("performanceTitle");

        const message =
            document.getElementById("performanceMessage");

        if (percentage >= 80) {

            title.textContent = "Excellent Performance!";

            message.textContent =
                "Great work! You demonstrated a strong understanding of the topics.";

        } else if (percentage >= 60) {

            title.textContent = "Good Performance!";

            message.textContent =
                "Good effort! Keep practising to improve your interview skills.";

        } else if (percentage >= 40) {

            title.textContent = "Keep Improving!";

            message.textContent =
                "You are making progress. Review the concepts and practise more questions.";

        } else {

            title.textContent = "Practice Makes Progress!";

            message.textContent =
                "Review the concepts and keep practising to improve your interview skills.";
        }

        loadingArea.classList.add("d-none");
        errorArea.classList.add("d-none");
        resultContent.classList.remove("d-none");
    }

    // Validate session ID.
    if (!sessionId || !Number.isInteger(Number(sessionId))) {

        showError("Invalid interview session ID.");
        return;
    }

    // Read the result calculated by the backend.
    const storedResult = sessionStorage.getItem(
        `interviewResult_${sessionId}`
    );

    if (!storedResult) {

        showError(
            "Interview result not found. Please calculate your score from the interview page."
        );

        return;
    }

    try {

        const result = JSON.parse(storedResult);

        displayResult(result);

    } catch (error) {

        console.error("Result display error:", error);

        showError("Unable to display your interview result.");
    }

});
