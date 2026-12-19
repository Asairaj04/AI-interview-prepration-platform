
document.addEventListener("DOMContentLoaded", () => {

    // =====================================================
    // 1. HTML ELEMENTS
    // =====================================================

    const loadingState = document.getElementById("loadingState");
    const errorState = document.getElementById("errorState");
    const interviewScreen = document.getElementById("interviewScreen");

    const questionCounter = document.getElementById("questionCounter");
    const progressText = document.getElementById("progressText");
    const progressBar = document.getElementById("progressBar");

    const jobRole = document.getElementById("jobRole");
    const interviewRound = document.getElementById("interviewRound");
    const difficulty = document.getElementById("difficulty");
    const totalQuestionsElement = document.getElementById("totalQuestions");
    const technologies = document.getElementById("technologies");

    const questionTypeElement = document.getElementById("questionType");
    const questionMarks = document.getElementById("questionMarks");
    const questionText = document.getElementById("questionText");

    const answerArea = document.getElementById("answerArea");
    const feedbackArea = document.getElementById("feedbackArea");
    const draftStatus = document.getElementById("draftStatus");

    const previousButton = document.getElementById("previousButton");
    const nextButton = document.getElementById("nextButton");
    const submitAnswerButton =
        document.getElementById("submitAnswerButton");

    // Create the Calculate Score button if it is missing
    // from interview.html.
    let calculateScoreButton =
        document.getElementById("calculateScoreButton");

    if (!calculateScoreButton && nextButton) {

        calculateScoreButton = document.createElement("button");

        calculateScoreButton.type = "button";
        calculateScoreButton.id = "calculateScoreButton";
        calculateScoreButton.className = "btn btn-warning d-none";
        calculateScoreButton.textContent = "Calculate Score";
        calculateScoreButton.disabled = true;

        nextButton.parentElement.appendChild(calculateScoreButton);
    }

    // Create the explanatory message if it is missing.
    let calculateScoreHint =
        document.getElementById("calculateScoreHint");

    if (!calculateScoreHint && nextButton) {

        calculateScoreHint = document.createElement("p");

        calculateScoreHint.id = "calculateScoreHint";
        calculateScoreHint.className =
            "small text-muted text-end mt-3 d-none";

        nextButton.closest(".card-body")
            .appendChild(calculateScoreHint);
    }


    // =====================================================
    // 2. CHECK REQUIRED HTML ELEMENTS
    // =====================================================

    const requiredElements = {
        loadingState,
        errorState,
        interviewScreen,
        questionCounter,
        progressText,
        progressBar,
        jobRole,
        interviewRound,
        difficulty,
        totalQuestionsElement,
        technologies,
        questionTypeElement,
        questionMarks,
        questionText,
        answerArea,
        feedbackArea,
        previousButton,
        nextButton,
        submitAnswerButton,
        calculateScoreButton
    };

    const missingElements = Object.entries(requiredElements)
        .filter(([, element]) => !element)
        .map(([name]) => name);

    if (missingElements.length > 0) {

        console.error("Missing HTML elements:", missingElements);

        if (errorState) {
            errorState.textContent =
                "Some interview page elements are missing: " +
                missingElements.join(", ");

            errorState.classList.remove("d-none");
        }

        return;
    }


    // =====================================================
    // 3. SESSION AND AUTHENTICATION
    // =====================================================

    const params = new URLSearchParams(window.location.search);

    const sessionId = Number(params.get("sessionId"));

    const token =
        sessionStorage.getItem("authToken") ||
        localStorage.getItem("authToken");

    let interview = null;
    let questions = [];
    let currentIndex = 0;

    // Temporary answers stored in browser memory.
    const draftAnswers = new Map();

    // Answer submission information stored in browser memory.
    // The database remains the final source of truth.
    const submittedAnswers = new Map();

    let isSubmitting = false;
    let isCalculatingScore = false;

    // Prevent outdated database-status requests from changing
    // the button after the user navigates to another question.
    let completionStatusRequestId = 0;


    // =====================================================
    // 4. COMMON FUNCTIONS
    // =====================================================

    function showError(message) {

        loadingState.classList.add("d-none");
        interviewScreen.classList.add("d-none");

        errorState.textContent = message;
        errorState.classList.remove("d-none");
    }


    function titleCase(value) {

        return String(value || "")
            .replaceAll("_", " ")
            .replace(/\b\w/g, character =>
                character.toUpperCase()
            );
    }


    function getQuestionId(question) {
        return question.questionId ?? question.question_id;
    }


    function getQuestionType(question) {
        return question.questionType || question.question_type || "";
    }


    function getQuestionText(question) {
        return question.questionText || question.question_text || "";
    }


    function getQuestionMarks(question) {
        return question.marks ?? question.question_marks ?? 0;
    }


    async function parseResponse(response) {

        let result;

        try {
            result = await response.json();
        } catch (error) {
            throw new Error("The server returned an invalid response.");
        }

        if (!response.ok || !result.success) {

            throw new Error(
                result.message || "Request failed."
            );
        }

        return result;
    }


    // =====================================================
    // 5. LOAD INTERVIEW
    // =====================================================

    async function loadInterview() {

        if (!Number.isInteger(sessionId) || sessionId <= 0) {

            showError("Invalid interview session ID.");
            return;
        }

        if (!token) {

            showError(
                "Please log in again. Authentication token not found."
            );

            return;
        }

        try {

            const response = await fetch(
                `/api/interviews/${sessionId}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const result = await parseResponse(response);

            interview = result.interview;

            if (!interview) {
                throw new Error("Interview details were not returned.");
            }

            questions = Array.isArray(interview.questions)
                ? interview.questions
                : [];

            if (questions.length === 0) {

                throw new Error(
                    "No interview questions are available. Please generate questions before starting the interview."
                );
            }

            displayInterviewDetails();

            renderQuestion();

            loadingState.classList.add("d-none");
            interviewScreen.classList.remove("d-none");

        } catch (error) {

            console.error("Interview loading error:", error);

            showError(error.message);
        }
    }


    // =====================================================
    // 6. DISPLAY INTERVIEW DETAILS
    // =====================================================

    function displayInterviewDetails() {

        jobRole.textContent =
            interview.role_name ||
            interview.custom_role ||
            "Custom Job Role";

        interviewRound.textContent =
            titleCase(interview.interview_round);

        difficulty.textContent =
            titleCase(interview.difficulty);

        totalQuestionsElement.textContent = questions.length;

        technologies.innerHTML = "";

        let technologyList = interview.technologies || [];

        if (typeof technologyList === "string") {

            try {
                technologyList = JSON.parse(technologyList);
            } catch {
                technologyList = technologyList.split(",");
            }
        }

        if (Array.isArray(technologyList)) {

            technologyList.forEach(item => {

                const badge = document.createElement("span");

                badge.className = "technology-badge";
                badge.textContent = item;

                technologies.appendChild(badge);
            });
        }
    }


    // =====================================================
    // 7. GET CURRENT ANSWER
    // =====================================================

    function getCurrentAnswer() {

        const question = questions[currentIndex];

        if (!question) {
            return "";
        }

        const type = getQuestionType(question);

        if (type === "mcq") {

            const selected = answerArea.querySelector(
                'input[name="mcqAnswer"]:checked'
            );

            return selected ? selected.value : "";
        }

        const textarea =
            document.getElementById("answerInput");

        return textarea ? textarea.value.trim() : "";
    }


    // =====================================================
    // 8. SAVE TEMPORARY ANSWER
    // =====================================================

    function saveDraft() {

        const question = questions[currentIndex];

        if (!question) {
            return;
        }

        const questionId = getQuestionId(question);
        const answer = getCurrentAnswer();

        // Do not change a previously submitted answer.
        if (submittedAnswers.has(questionId)) {
            return;
        }

        if (answer) {

            draftAnswers.set(questionId, answer);

        } else {

            draftAnswers.delete(questionId);
        }

        updateDraftStatus();
    }


    function updateDraftStatus() {

        if (!draftStatus) {
            return;
        }

        draftStatus.textContent =
            `${draftAnswers.size} answers drafted. ` +
            "Submitted answers are saved on the server.";
    }


    // =====================================================
    // 9. DATABASE COMPLETION STATUS
    // =====================================================

    async function checkCompletionStatusFromDatabase() {

        const response = await fetch(
            `/api/interviews/${sessionId}/completion-status`,
            {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const result = await parseResponse(response);

        if (!result.completionStatus) {

            throw new Error(
                "The database completion status was not returned."
            );
        }

        const status = result.completionStatus;

        return {
            totalQuestions: Number(status.totalQuestions) || 0,

            answeredQuestions:
                Number(status.answeredQuestions) || 0,

            unansweredQuestions:
                Number(status.unansweredQuestions) || 0,

            pendingEvaluations:
                Number(status.pendingEvaluations) || 0,

            canCalculateScore:
                status.canCalculateScore === true
        };
    }


    // =====================================================
    // 10. UPDATE CALCULATE SCORE BUTTON FROM MYSQL
    // =====================================================

    async function updateCalculateScoreButton() {

        const requestId = ++completionStatusRequestId;

        const isLastQuestion =
            currentIndex === questions.length - 1;

        // Show this button only on the final question.
        calculateScoreButton.classList.toggle(
            "d-none",
            !isLastQuestion
        );

        if (calculateScoreHint) {

            calculateScoreHint.classList.toggle(
                "d-none",
                !isLastQuestion
            );
        }

        // If the user moves away from the final question,
        // invalidate any previous status request.
        if (!isLastQuestion) {
            return;
        }

        // Always disable before checking the database.
        calculateScoreButton.disabled = true;

        calculateScoreButton.textContent =
            "Checking Database...";

        if (calculateScoreHint) {

            calculateScoreHint.textContent =
                "Checking whether all answers are saved and evaluated.";
        }

        try {

            const status =
                await checkCompletionStatusFromDatabase();

            // Ignore old or outdated requests.
            if (requestId !== completionStatusRequestId) {
                return;
            }

            // Ensure the user is still on the final question.
            if (currentIndex !== questions.length - 1) {
                return;
            }

            const allAnswersCompleted =
                status.canCalculateScore &&
                status.totalQuestions === questions.length &&
                status.answeredQuestions === questions.length &&
                status.unansweredQuestions === 0 &&
                status.pendingEvaluations === 0;

            calculateScoreButton.disabled =
                !allAnswersCompleted || isCalculatingScore;

            calculateScoreButton.textContent =
                isCalculatingScore
                    ? "Calculating Score..."
                    : allAnswersCompleted
                        ? "Calculate Score"
                        : "Incomplete Answers";

            if (calculateScoreHint) {

                if (allAnswersCompleted) {

                    calculateScoreHint.textContent =
                        "All answers are saved and evaluated. Your score is ready.";

                } else {

                    calculateScoreHint.textContent =
                        `${status.answeredQuestions} of ${status.totalQuestions} answers saved. ` +
                        `${status.unansweredQuestions} unanswered. ` +
                        `${status.pendingEvaluations} evaluations pending.`;
                }
            }

        } catch (error) {

            console.error(
                "Database completion status error:",
                error
            );

            if (requestId !== completionStatusRequestId) {
                return;
            }

            calculateScoreButton.disabled = true;

            calculateScoreButton.textContent =
                "Unable to Verify Answers";

            if (calculateScoreHint) {

                calculateScoreHint.textContent =
                    "Unable to check MySQL. Please check the backend completion-status API.";
            }
        }
    }


    // =====================================================
    // 11. RENDER QUESTION
    // =====================================================

    function renderQuestion() {

        const question = questions[currentIndex];

        if (!question) {
            return;
        }

        const questionId = getQuestionId(question);
        const type = getQuestionType(question);

        questionCounter.textContent =
            `Question ${currentIndex + 1} of ${questions.length}`;

        questionTypeElement.textContent =
            titleCase(type);

        questionMarks.textContent =
            getQuestionMarks(question);

        questionText.textContent =
            getQuestionText(question);

        const percentage =
            ((currentIndex + 1) / questions.length) * 100;

        progressBar.style.width = `${percentage}%`;

        progressText.textContent =
            `${Math.round(percentage)}%`;

        answerArea.innerHTML = "";
        feedbackArea.innerHTML = "";

        const savedAnswer =
            draftAnswers.get(questionId) || "";

        if (type === "mcq") {

            renderMCQ(question, savedAnswer);

        } else {

            renderTextAnswer(question, savedAnswer);
        }

        // Navigation buttons.
        previousButton.disabled = currentIndex === 0;

        nextButton.disabled =
            currentIndex === questions.length - 1;

        nextButton.textContent =
            currentIndex === questions.length - 1
                ? "Last Question"
                : "Next Question";

        // Check current answer submission state.
        const submitted =
            submittedAnswers.get(questionId);

        if (!submitted) {

            submitAnswerButton.disabled = false;

            submitAnswerButton.textContent =
                "Submit Answer";

        } else if (
            type !== "mcq" &&
            !submitted.evaluationCompleted
        ) {

            submitAnswerButton.disabled = false;

            submitAnswerButton.textContent =
                "Retry AI Evaluation";

        } else {

            submitAnswerButton.disabled = true;

            submitAnswerButton.textContent =
                "Answer Submitted";
        }

        // Lock the answer input after server submission.
        // The user must not edit a saved answer locally.
        if (submitted && submitted.saved) {

            answerArea
                .querySelectorAll("input, textarea")
                .forEach(element => {
                    element.disabled = true;
                });
        }

        if (submitted) {

            displayFeedback(
                submitted.feedback,
                submitted.evaluation
            );
        }

        updateDraftStatus();

        // Check MySQL when the final question is displayed.
        updateCalculateScoreButton();
    }


    // =====================================================
    // 12. DISPLAY MCQ OPTIONS
    // =====================================================

    function renderMCQ(question, savedAnswer) {

        const options = question.options || [];

        if (!Array.isArray(options) || options.length === 0) {

            answerArea.textContent =
                "No options available for this question.";

            return;
        }

        options.forEach(option => {

            const label = document.createElement("label");

            label.className = "answer-option";

            const radio = document.createElement("input");

            radio.type = "radio";
            radio.name = "mcqAnswer";

            const optionLabel =
                typeof option === "string"
                    ? option
                    : option.label;

            const optionValue =
                typeof option === "string"
                    ? option
                    : option.label;

            const optionDescription =
                typeof option === "string"
                    ? ""
                    : option.text || "";

            radio.value = optionValue;

            if (savedAnswer === optionValue) {
                radio.checked = true;
            }

            radio.addEventListener("change", saveDraft);

            const optionText = document.createElement("span");

            optionText.textContent =
                optionDescription
                    ? `${optionLabel}. ${optionDescription}`
                    : String(optionLabel);

            label.appendChild(radio);
            label.appendChild(optionText);

            answerArea.appendChild(label);
        });
    }


    // =====================================================
    // 13. DISPLAY TEXT OR CODE ANSWER AREA
    // =====================================================

    function renderTextAnswer(question, savedAnswer) {

        const type = getQuestionType(question);

        const textarea = document.createElement("textarea");

        textarea.id = "answerInput";

        textarea.className =
            "form-control answer-textarea";

        textarea.placeholder =
            type === "code"
                ? "Write your code here..."
                : "Write your answer here...";

        textarea.maxLength = 10000;

        textarea.value = savedAnswer;

        if (type === "code") {

            textarea.classList.add("code-answer");
            textarea.spellcheck = false;
        }

        textarea.addEventListener("input", saveDraft);

        answerArea.appendChild(textarea);
    }


    // =====================================================
    // 14. DISPLAY FEEDBACK SAFELY
    // =====================================================

    function addFeedbackValue(container, key, value, depth = 0) {

        if (value === null || value === undefined) {
            return;
        }

        if (depth > 3) {
            return;
        }

        const section = document.createElement("div");

        section.className = "mb-3";

        const heading = document.createElement("h6");

        heading.textContent = titleCase(key);

        section.appendChild(heading);

        if (Array.isArray(value)) {

            const list = document.createElement("ul");

            value.forEach(item => {

                const li = document.createElement("li");

                li.textContent =
                    typeof item === "object"
                        ? JSON.stringify(item)
                        : String(item);

                list.appendChild(li);
            });

            section.appendChild(list);

        } else if (typeof value === "object") {

            Object.entries(value).forEach(
                ([childKey, childValue]) => {

                    addFeedbackValue(
                        section,
                        childKey,
                        childValue,
                        depth + 1
                    );
                }
            );

        } else {

            const paragraph = document.createElement("p");

            paragraph.textContent = String(value);

            section.appendChild(paragraph);
        }

        container.appendChild(section);
    }


    function displayFeedback(feedback, evaluation) {

        feedbackArea.innerHTML = "";

        if (!feedback && !evaluation) {
            return;
        }

        const card = document.createElement("div");

        card.className = "feedback-card";

        const title = document.createElement("h5");

        title.textContent = "Answer Feedback";

        card.appendChild(title);

        if (feedback) {

            Object.entries(feedback).forEach(([key, value]) => {

                addFeedbackValue(card, key, value);
            });
        }

        if (evaluation) {

            const aiTitle = document.createElement("h5");

            aiTitle.className = "mt-4";

            aiTitle.textContent =
                "AI-Generated Evaluation";

            card.appendChild(aiTitle);

            const data =
                evaluation.feedback ||
                evaluation.evaluation ||
                evaluation;

            Object.entries(data).forEach(([key, value]) => {

                if ([
                    "success",
                    "message",
                    "responseId"
                ].includes(key)) {
                    return;
                }

                addFeedbackValue(card, key, value);
            });

            if (evaluation.message && !evaluation.success) {

                const errorMessage =
                    document.createElement("p");

                errorMessage.className = "text-danger";

                errorMessage.textContent =
                    evaluation.message;

                card.appendChild(errorMessage);
            }
        }

        feedbackArea.appendChild(card);
    }


    // =====================================================
    // 15. EVALUATE SAVED WRITTEN OR CODING ANSWER
    // =====================================================

    async function evaluateSavedAnswer(questionId) {

        const submitted =
            submittedAnswers.get(questionId);

        if (!submitted || !submitted.responseId) {

            throw new Error(
                "Saved answer information is not available for evaluation."
            );
        }

        const evaluationResponse = await fetch(
            `/api/interviews/${sessionId}/responses/${submitted.responseId}/evaluate`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const evaluation =
            await parseResponse(evaluationResponse);

        if (!evaluation.feedback) {

            throw new Error(
                "AI evaluation was not returned successfully."
            );
        }

        submitted.evaluation = evaluation;
        submitted.evaluationCompleted = true;

        submittedAnswers.set(
            questionId,
            submitted
        );

        return evaluation;
    }


    // =====================================================
    // 16. UPDATE SUBMIT BUTTON STATE
    // =====================================================

    function updateSubmitButtonState(question) {

        const questionId = getQuestionId(question);
        const type = getQuestionType(question);

        const submitted =
            submittedAnswers.get(questionId);

        if (!submitted) {

            submitAnswerButton.disabled = false;

            submitAnswerButton.textContent =
                "Submit Answer";

        } else if (
            type !== "mcq" &&
            !submitted.evaluationCompleted
        ) {

            submitAnswerButton.disabled = isSubmitting;

            submitAnswerButton.textContent =
                isSubmitting
                    ? "Evaluating..."
                    : "Retry AI Evaluation";

        } else {

            submitAnswerButton.disabled = true;

            submitAnswerButton.textContent =
                "Answer Submitted";
        }
    }


    // =====================================================
    // 17. SUBMIT ANSWER TO MYSQL
    // =====================================================

    async function submitCurrentAnswer() {

        if (isSubmitting) {
            return;
        }

        const question = questions[currentIndex];

        if (!question) {
            return;
        }

        const questionId = getQuestionId(question);
        const type = getQuestionType(question);

        isSubmitting = true;

        submitAnswerButton.disabled = true;

        try {

            const existingSubmission =
                submittedAnswers.get(questionId);


            // ---------------------------------------------
            // A. RETRY AI EVALUATION
            // ---------------------------------------------

            if (existingSubmission && existingSubmission.saved) {

                if (
                    type === "mcq" ||
                    existingSubmission.evaluationCompleted
                ) {
                    return;
                }

                submitAnswerButton.textContent =
                    "Retrying AI Evaluation...";

                const evaluation =
                    await evaluateSavedAnswer(questionId);

                displayFeedback(
                    existingSubmission.feedback,
                    evaluation
                );

                console.log(
                    "AI evaluation retry successful:",
                    evaluation
                );

                return;
            }


            // ---------------------------------------------
            // B. GET CURRENT ANSWER
            // ---------------------------------------------

            const answer = getCurrentAnswer();

            if (!answer) {

                throw new Error(
                    type === "mcq"
                        ? "Please select an option first."
                        : "Please enter your answer first."
                );
            }

            const payload = {
                questionId
            };

            if (type === "mcq") {

                payload.selectedOption = answer;

            } else {

                payload.answerText = answer;
            }


            // ---------------------------------------------
            // C. SAVE ANSWER IN MYSQL
            // ---------------------------------------------

            submitAnswerButton.textContent =
                "Submitting...";

            const response = await fetch(
                `/api/interviews/${sessionId}/answers`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify(payload)
                }
            );

            const result =
                await parseResponse(response);

            if (
                type !== "mcq" &&
                !result.responseId
            ) {

                throw new Error(
                    "The answer was submitted, but the response ID was not returned. Check the backend submit-answer controller."
                );
            }


            // ---------------------------------------------
            // D. STORE SAVED ANSWER
            // ---------------------------------------------

            const submission = {

                saved: true,

                responseId: result.responseId || null,

                feedback: result.feedback || null,

                evaluation: null,

                evaluationCompleted: type === "mcq"
            };

            submittedAnswers.set(
                questionId,
                submission
            );

            draftAnswers.set(
                questionId,
                answer
            );

            // Prevent changes to an answer already saved
            // in the database.
            answerArea
                .querySelectorAll("input, textarea")
                .forEach(element => {
                    element.disabled = true;
                });


            // ---------------------------------------------
            // E. EVALUATE WRITTEN AND CODING ANSWERS
            // ---------------------------------------------

            if (type !== "mcq") {

                submitAnswerButton.textContent =
                    "Evaluating with AI...";

                try {

                    const evaluation =
                        await evaluateSavedAnswer(questionId);

                    submission.evaluation = evaluation;

                    submission.evaluationCompleted = true;

                    submittedAnswers.set(
                        questionId,
                        submission
                    );

                } catch (evaluationError) {

                    console.error(
                        "AI evaluation error:",
                        evaluationError
                    );

                    submission.evaluationCompleted = false;

                    submission.evaluation = {

                        success: false,

                        message:
                            "Your answer was saved, but AI evaluation could not be completed. " +
                            evaluationError.message
                    };

                    submittedAnswers.set(
                        questionId,
                        submission
                    );

                    displayFeedback(
                        submission.feedback,
                        submission.evaluation
                    );

                    submitAnswerButton.disabled = false;

                    submitAnswerButton.textContent =
                        "Retry AI Evaluation";

                    return;
                }
            }


            // ---------------------------------------------
            // F. DISPLAY FEEDBACK
            // ---------------------------------------------

            displayFeedback(
                submission.feedback,
                submission.evaluation
            );

            console.log("Answer submission:", result);

            console.log(
                "AI evaluation:",
                submission.evaluation
            );

        } catch (error) {

            console.error(
                "Answer submission error:",
                error
            );

            alert(error.message);

        } finally {

            isSubmitting = false;

            updateSubmitButtonState(question);

            updateDraftStatus();

            // Refresh button state using actual MySQL data.
            updateCalculateScoreButton();
        }
    }


    // =====================================================
    // 18. PREVIOUS AND NEXT BUTTONS
    // =====================================================

    previousButton.addEventListener("click", () => {

        saveDraft();

        if (currentIndex > 0) {

            currentIndex--;

            renderQuestion();
        }
    });


    nextButton.addEventListener("click", () => {

        saveDraft();

        if (currentIndex < questions.length - 1) {

            currentIndex++;

            renderQuestion();
        }
    });


    // =====================================================
    // 19. CALCULATE FINAL INTERVIEW SCORE
    // =====================================================

    async function calculateInterviewScore() {

        if (isCalculatingScore) {
            return;
        }

        // Only allow calculation on the final question.
        if (currentIndex !== questions.length - 1) {
            return;
        }

        isCalculatingScore = true;

        calculateScoreButton.disabled = true;

        calculateScoreButton.textContent =
            "Checking Answers...";

        try {

            // ---------------------------------------------
            // A. CHECK MYSQL AGAIN BEFORE CALCULATION
            // ---------------------------------------------

            const status =
                await checkCompletionStatusFromDatabase();

            const allAnswersCompleted =
                status.canCalculateScore &&
                status.totalQuestions === questions.length &&
                status.answeredQuestions === questions.length &&
                status.unansweredQuestions === 0 &&
                status.pendingEvaluations === 0;

            if (!allAnswersCompleted) {

                alert(
                    `Interview is incomplete.\n\n` +
                    `Total questions: ${status.totalQuestions}\n` +
                    `Answered questions: ${status.answeredQuestions}\n` +
                    `Unanswered questions: ${status.unansweredQuestions}\n` +
                    `Pending AI evaluations: ${status.pendingEvaluations}\n\n` +
                    `Please complete all answers before calculating your score.`
                );

                return;
            }


            // ---------------------------------------------
            // B. CONFIRM FINAL SUBMISSION
            // ---------------------------------------------

            const confirmed = confirm(
                "All answers are saved and evaluated.\n\n" +
                "Are you sure you want to finish this interview and calculate your score?"
            );

            if (!confirmed) {
                return;
            }


            // ---------------------------------------------
            // C. CALCULATE SCORE THROUGH BACKEND
            // ---------------------------------------------

            calculateScoreButton.textContent =
                "Calculating Score...";

            const response = await fetch(
                `/api/interviews/${sessionId}/complete`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const result =
                await parseResponse(response);

            if (!result.result) {

                throw new Error(
                    "The server did not return the final interview score."
                );
            }


            // ---------------------------------------------
            // D. SAVE RESULT FOR THE RESULT PAGE
            // ---------------------------------------------

            sessionStorage.setItem(
                `interviewResult_${sessionId}`,
                JSON.stringify(result.result)
            );


            // ---------------------------------------------
            // E. OPEN RESULT PAGE
            // ---------------------------------------------

            window.location.href =
                `/result.html?sessionId=${sessionId}`;

        } catch (error) {

            console.error(
                "Calculate score error:",
                error
            );

            alert(error.message);

        } finally {

            isCalculatingScore = false;

            // Do not update the button if navigation is occurring.
            if (document.visibilityState === "visible") {

                updateCalculateScoreButton();
            }
        }
    }


    // =====================================================
    // 20. BUTTON EVENT LISTENERS
    // =====================================================

    submitAnswerButton.addEventListener(
        "click",
        submitCurrentAnswer
    );

    calculateScoreButton.addEventListener(
        "click",
        calculateInterviewScore
    );


    // =====================================================
    // 21. START APPLICATION
    // =====================================================

    loadInterview();

});
