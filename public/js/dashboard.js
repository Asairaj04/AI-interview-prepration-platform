
// =====================================
// INTERVIEW PREPARATION PLATFORM
// DASHBOARD WITH AUTOMATIC GENERATION STATUS
// =====================================

const API_BASE = "/api";

const TOKEN_KEY = "authToken";
const USER_KEY = "authUser";

const userNameElement = document.getElementById("userName");
const userEmailElement = document.getElementById("userEmail");
const navUserNameElement = document.getElementById("navUserName");

const totalInterviewsElement =
    document.getElementById("totalInterviews");

const completedInterviewsElement =
    document.getElementById("completedInterviews");

const activeInterviewsElement =
    document.getElementById("activeInterviews");

const answeredQuestionsElement =
    document.getElementById("answeredQuestions");

const historyBody = document.getElementById("historyBody");
const dashboardMessage =
    document.getElementById("dashboardMessage");

const refreshButton = document.getElementById("refreshButton");
const logoutButton = document.getElementById("logoutButton");


// =====================================
// POLLING SETTINGS
// =====================================

const POLL_INTERVAL = 3000;

let pollingTimer = null;
let historyRequestInProgress = false;
let retryInProgress = false;


// =====================================
// ESCAPE HTML
// =====================================

function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => {

        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];
    });
}


// =====================================
// DASHBOARD MESSAGES
// =====================================

function showDashboardMessage(message, type = "danger") {

    dashboardMessage.textContent = message;

    dashboardMessage.className = `alert alert-${type}`;
}


function hideDashboardMessage() {

    dashboardMessage.textContent = "";

    dashboardMessage.className = "alert d-none";
}


// =====================================
// AUTHENTICATION
// =====================================

function getToken() {

    return sessionStorage.getItem(TOKEN_KEY) ||
        localStorage.getItem(TOKEN_KEY);
}


function redirectToLogin() {

    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);

    sessionStorage.removeItem(USER_KEY);
    localStorage.removeItem(USER_KEY);

    window.location.replace("/login.html");
}


// =====================================
// PROTECTED API REQUEST
// =====================================

async function apiRequest(endpoint, options = {}) {

    const token = getToken();

    if (!token) {

        redirectToLogin();

        throw new Error("Please log in to continue.");
    }

    const response = await fetch(
        `${API_BASE}${endpoint}`,
        {
            ...options,

            headers: {
                "Accept": "application/json",
                "Authorization": `Bearer ${token}`,

                ...(options.body ? {
                    "Content-Type": "application/json"
                } : {}),

                ...(options.headers || {})
            }
        }
    );

    const data = await response.json().catch(() => null);

    if (response.status === 401) {

        redirectToLogin();

        throw new Error("Your login session has expired.");
    }

    if (!response.ok || !data || data.success !== true) {

        throw new Error(
            data?.message || "Unable to retrieve information."
        );
    }

    return data;
}


// =====================================
// FORMAT DATE
// =====================================

function formatDate(value) {

    if (!value) {
        return "Not available";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Not available";
    }

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}


// =====================================
// STATUS CSS CLASS
// =====================================

function getStatusClass(status) {

    const allowed = [
        "completed",
        "in_progress",
        "ready",
        "generating",
        "failed"
    ];

    return allowed.includes(status)
        ? status
        : "failed";
}


// =====================================
// STATUS LABEL
// =====================================

function getStatusLabel(status) {

    const labels = {
        generating: "Generating Questions",
        ready: "Ready",
        in_progress: "In Progress",
        completed: "Completed",
        failed: "Generation Failed"
    };

    return labels[status] || "Unknown";
}


// =====================================
// INTERVIEW ACTION
// =====================================

function getInterviewAction(interview) {

    const sessionId = Number(interview.session_id);

    const status = String(
        interview.status || ""
    ).toLowerCase();

    if (!Number.isInteger(sessionId) || sessionId <= 0) {
        return "Unavailable";
    }

    if (status === "ready") {
        return `
            <a href="/interview.html?sessionId=${sessionId}"
               class="btn btn-success btn-sm">
                Start Interview
            </a>
        `;
    }

    if (status === "in_progress") {
        return `
            <a href="/interview.html?sessionId=${sessionId}"
               class="btn btn-primary btn-sm">
                Continue Interview
            </a>
        `;
    }

    if (status === "generating") {
        return `
            <span class="text-warning small">
                Generating...
            </span>
        `;
    }

    if (status === "completed") {
        return `
            <span class="text-success small">
                Completed
            </span>
        `;
    }

    if (status === "failed") {
        return `
            <button class="btn btn-outline-warning btn-sm"
                    data-retry-session="${sessionId}">
                Retry Generation
            </button>
        `;
    }

    return "";
}


// =====================================
// VIEW QUESTIONS MODAL ELEMENTS
// =====================================

const questionsModalElement =
    document.getElementById("questionsModal");

const questionsModalTitle =
    document.getElementById("questionsModalTitle");

const questionsModalSubtitle =
    document.getElementById("questionsModalSubtitle");

const questionsModalBody =
    document.getElementById("questionsModalBody");

const modalQuestionCount =
    document.getElementById("modalQuestionCount");


// =====================================
// DISPLAY LOADING MESSAGE
// =====================================

function showQuestionsLoading() {

    questionsModalBody.innerHTML = `
        <div class="text-center py-5">

            <div
                class="spinner-border text-primary"
                role="status">
            </div>

            <p class="mt-3">
                Loading interview questions...
            </p>

        </div>
    `;
}


// =====================================
// DISPLAY ERROR
// =====================================

function showQuestionsError(message) {

    questionsModalBody.innerHTML = "";

    const error = document.createElement("div");

    error.className = "alert alert-danger";
    error.textContent = message;

    questionsModalBody.appendChild(error);

    modalQuestionCount.textContent = "";
}


// =====================================
// DISPLAY QUESTIONS
// =====================================

function displayInterviewQuestions(interview) {

    const questions = Array.isArray(interview.questions)
        ? interview.questions
        : [];

    questionsModalBody.innerHTML = "";

    if (questions.length === 0) {

        showQuestionsError(
            "No generated questions are available for this interview."
        );

        return;
    }

    const role =
        interview.role_name ||
        interview.custom_role ||
        "Interview";

    questionsModalTitle.textContent =
        `${role} - Interview Questions`;

    questionsModalSubtitle.textContent =
        `Session #${interview.session_id} | ` +
        `${interview.interview_round || ""} | ` +
        `${interview.difficulty || ""}`;

    modalQuestionCount.textContent =
        `${questions.length} Questions`;

    questions.forEach((question, index) => {

        const card = document.createElement("div");

        card.className =
            "question-preview-card border rounded-3 p-3 mb-3";


        // Question header
        const header = document.createElement("div");

        header.className =
            "d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2";


        const number = document.createElement("span");

        number.className = "fw-bold";

        number.textContent =
            `Question ${question.questionOrder || index + 1}`;


        const metadata = document.createElement("div");

        metadata.className = "d-flex gap-2";


        const typeBadge = document.createElement("span");

        typeBadge.className = "badge bg-primary";

        typeBadge.textContent =
            String(question.questionType || "text").toUpperCase();


        const marksBadge = document.createElement("span");

        marksBadge.className = "badge bg-secondary";

        marksBadge.textContent =
            `Marks: ${question.marks ?? 0}`;


        metadata.append(typeBadge, marksBadge);

        header.append(number, metadata);


        // Question text
        const questionText = document.createElement("p");

        questionText.className =
            "mb-3 question-preview-text";

        questionText.textContent =
            question.questionText || "Question text unavailable.";


        card.append(header, questionText);


        // Display MCQ options.
        if (question.questionType === "mcq") {

            let options = question.options || [];

            // Handle JSON strings as well as arrays.
            if (typeof options === "string") {

                try {
                    options = JSON.parse(options);
                } catch {
                    options = [];
                }
            }

            if (Array.isArray(options) && options.length > 0) {

                const optionsHeading =
                    document.createElement("strong");

                optionsHeading.className = "small";
                optionsHeading.textContent = "Options";

                const list = document.createElement("ol");

                list.className = "mt-2 mb-0";

                options.forEach(option => {

                    const item = document.createElement("li");

                    item.className = "mb-2";

                    if (typeof option === "string") {

                        item.textContent = option;

                    } else {

                        item.textContent =
                            `${option.label || ""}. ${option.text || ""}`;
                    }

                    list.appendChild(item);
                });

                card.append(optionsHeading, list);
            }
        }

        // Written/coding question description.
        if (question.questionType === "text") {

            const typeInfo = document.createElement("p");

            typeInfo.className = "small text-muted mb-0";

            typeInfo.textContent =
                "Answer type: Written response";

            card.appendChild(typeInfo);
        }

        if (question.questionType === "code") {

            const typeInfo = document.createElement("p");

            typeInfo.className = "small text-muted mb-0";

            typeInfo.textContent =
                "Answer type: Coding response";

            card.appendChild(typeInfo);
        }

        questionsModalBody.appendChild(card);
    });
}


// =====================================
// OPEN AND LOAD QUESTIONS
// =====================================

async function viewInterviewQuestions(sessionId, button) {

    const id = Number(sessionId);

    if (!Number.isInteger(id) || id <= 0) {

        showDashboardMessage(
            "Invalid interview session ID."
        );

        return;
    }

    const modal = bootstrap.Modal.getOrCreateInstance(
        questionsModalElement
    );

    questionsModalTitle.textContent =
        "Interview Questions";

    questionsModalSubtitle.textContent =
        `Session #${id}`;

    modalQuestionCount.textContent = "";

    showQuestionsLoading();

    modal.show();

    if (button) {

        button.disabled = true;

        button.textContent = "Loading...";
    }

    try {

        // Fetch questions belonging to this specific session.
        const data = await apiRequest(
            `/interviews/${id}`
        );

        if (!data.interview) {

            throw new Error(
                "Interview information was not returned."
            );
        }

        displayInterviewQuestions(data.interview);

    } catch (error) {

        console.error(
            "View interview questions error:",
            error
        );

        showQuestionsError(error.message);

    } finally {

        if (button && button.isConnected) {

            button.disabled = false;

            button.textContent = "View Questions";
        }
    }
}


// =====================================
// VIEW QUESTIONS BUTTON EVENT
// =====================================

historyBody.addEventListener("click", event => {

    const button = event.target.closest(
        "[data-view-session]"
    );

    if (!button) {
        return;
    }

    const sessionId =
        button.dataset.viewSession;

    viewInterviewQuestions(
        sessionId,
        button
    );

});




// =====================================
// DISPLAY INTERVIEW HISTORY WITH SCORE
// =====================================

function displayInterviewHistory(interviews) {

    if (!Array.isArray(interviews) || interviews.length === 0) {

        historyBody.innerHTML = `
            <tr>
                <td colspan="9"
                    class="text-center py-4 text-muted">
                    No interview history available yet.
                </td>
            </tr>
        `;

        return;
    }

    historyBody.innerHTML = interviews
        .slice(0, 10)
        .map(interview => {

            const sessionId = Number(interview.session_id);

            const role = escapeHTML(
                interview.job_role || "Custom Role"
            );

            const round = escapeHTML(
                interview.interview_round || "-"
            );

            const difficulty = escapeHTML(
                interview.difficulty || "-"
            );

            const generatedQuestions =
                Number(interview.generated_questions || 0);

            const status = String(
                interview.status || "failed"
            ).toLowerCase();

            const statusClass =
                getStatusClass(status);

            const statusLabel =
                getStatusLabel(status);

            // ---------------------------------
            // SCORE INFORMATION
            // ---------------------------------

            const maximumMarks =
                Number(interview.maximum_marks || 0);

            const obtainedMarks =
                Number(interview.obtained_marks || 0);

            const percentage =
                Number(interview.score_percentage || 0);

            let scoreHTML = `
                <span class="text-muted">—</span>
            `;

            if (
                status === "completed" &&
                maximumMarks > 0
            ) {

                scoreHTML = `
                    <div class="interview-score">
                        <strong>
                            ${obtainedMarks.toFixed(2)}
                            /
                            ${maximumMarks.toFixed(2)}
                        </strong>

                        <span class="score-percentage">
                            ${percentage.toFixed(2)}%
                        </span>
                    </div>
                `;

            } else if (status === "completed") {

                scoreHTML = `
                    <span class="text-muted">
                        Not available
                    </span>
                `;
            }


            // ---------------------------------
            // VIEW QUESTIONS BUTTON
            // ---------------------------------

            const viewButton = `
                <button
                    type="button"
                    class="btn btn-outline-primary btn-sm"
                    data-view-session="${sessionId}">
                    View
                </button>
            `;


            // ---------------------------------
            // START / CONTINUE / RETRY BUTTON
            // ---------------------------------

            const action =
                getInterviewAction(interview);


            // ---------------------------------
            // FINAL TABLE ROW
            // ---------------------------------

            return `
                <tr>

                    <td class="fw-semibold">
                        ${role}
                    </td>

                    <td>
                        ${round}
                    </td>

                    <td>
                        ${difficulty}
                    </td>

                    <td>
                        ${generatedQuestions}
                    </td>

                    <td>
                        ${scoreHTML}
                    </td>

                    <td>
                        <span class="dashboard-status ${statusClass}">
                            ${escapeHTML(statusLabel)}
                        </span>
                    </td>

                    <td>
                        ${escapeHTML(
                            formatDate(interview.created_at)
                        )}
                    </td>

                    <td>
                        ${viewButton}
                    </td>

                    <td>
                        ${action}
                    </td>

                </tr>
            `;

        })
        .join("");
}



// =====================================
// DISPLAY STATISTICS
// =====================================

function displayStatistics(interviews) {

    const total = interviews.length;

    const completed = interviews.filter(
        interview => interview.status === "completed"
    ).length;

    const active = interviews.filter(
        interview => [
            "generating",
            "ready",
            "in_progress"
        ].includes(interview.status)
    ).length;

    const answered = interviews.reduce(
        (sum, interview) => {

            return sum +
                Number(interview.answered_questions || 0);

        },
        0
    );

    totalInterviewsElement.textContent = total;

    completedInterviewsElement.textContent =
        completed;

    activeInterviewsElement.textContent =
        active;

    answeredQuestionsElement.textContent =
        answered;
}


// =====================================
// AUTOMATIC STATUS REFRESH
// =====================================

function updateGenerationPolling(interviews) {

    const isGenerating = interviews.some(
        interview => interview.status === "generating"
    );

    const shouldPoll =
        isGenerating || retryInProgress;

    if (shouldPoll && !pollingTimer) {

        console.log(
            "Question generation detected. Dashboard auto-refresh started."
        );

        pollingTimer = setInterval(async () => {

            if (
                document.hidden ||
                historyRequestInProgress
            ) {
                return;
            }

            try {

                await loadInterviewHistory();

            } catch (error) {

                console.error(
                    "Dashboard polling error:",
                    error
                );
            }

        }, POLL_INTERVAL);
    }

    if (!shouldPoll && pollingTimer) {

        clearInterval(pollingTimer);

        pollingTimer = null;

        console.log(
            "No question generation is running. Dashboard polling stopped."
        );
    }
}


// =====================================
// LOAD USER PROFILE
// =====================================

async function loadUser() {

    const data = await apiRequest("/auth/me");

    const user = data.user;

    if (!user) {
        throw new Error("User information is unavailable.");
    }

    userNameElement.textContent =
        user.fullName || "Student";

    userEmailElement.textContent =
        user.email || "";

    navUserNameElement.textContent =
        user.fullName || "Student";

    sessionStorage.setItem(
        USER_KEY,
        JSON.stringify(user)
    );
}


// =====================================
// LOAD INTERVIEW HISTORY
// =====================================

async function loadInterviewHistory() {

    if (historyRequestInProgress) {
        return;
    }

    historyRequestInProgress = true;

    try {

        const data = await apiRequest(
            "/interviews/history"
        );

        const interviews = Array.isArray(data.interviews)
            ? data.interviews
            : [];

        displayStatistics(interviews);

        displayInterviewHistory(interviews);

        updateGenerationPolling(interviews);

    } finally {

        historyRequestInProgress = false;
    }
}


// =====================================
// RETRY GENERATION
// =====================================

historyBody.addEventListener("click", async event => {

    const button = event.target.closest(
        "[data-retry-session]"
    );

    if (!button || retryInProgress) {
        return;
    }

    const sessionId = Number(
        button.dataset.retrySession
    );

    if (!Number.isInteger(sessionId) || sessionId <= 0) {

        showDashboardMessage(
            "Invalid interview session ID."
        );

        return;
    }

    const confirmed = confirm(
        `Retry AI question generation for session ${sessionId}?`
    );

    if (!confirmed) {
        return;
    }

    retryInProgress = true;

    button.disabled = true;

    button.textContent = "Retrying...";

    updateGenerationPolling([]);

    showDashboardMessage(
        `Retrying question generation for session ${sessionId}...`,
        "info"
    );

    try {

        await apiRequest(
            `/interviews/${sessionId}/generate`,
            {
                method: "POST"
            }
        );

        showDashboardMessage(
            "Interview questions generated successfully.",
            "success"
        );

    } catch (error) {

        console.error(
            "Retry generation error:",
            error
        );

        showDashboardMessage(error.message);

    } finally {

        retryInProgress = false;

        await loadInterviewHistory().catch(error => {
            console.error(error);
        });
    }
});


// =====================================
// LOAD COMPLETE DASHBOARD
// =====================================

async function loadDashboard() {

    refreshButton.disabled = true;

    refreshButton.textContent = "Loading...";

    hideDashboardMessage();

    try {

        await loadUser();

        await loadInterviewHistory();

    } catch (error) {

        console.error("Dashboard error:", error);

        showDashboardMessage(error.message);

        if (getToken()) {

            historyBody.innerHTML = `
                <tr>
                    <td colspan="8"
                        class="text-center py-4 text-danger">
                        Unable to load interview history.
                    </td>
                </tr>
            `;
        }

    } finally {

        refreshButton.disabled = false;

        refreshButton.textContent =
            "Refresh Dashboard";
    }
}


// =====================================
// REFRESH BUTTON
// =====================================

refreshButton.addEventListener(
    "click",
    loadDashboard
);


// =====================================
// LOGOUT
// =====================================

logoutButton.addEventListener("click", () => {

    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);

    sessionStorage.removeItem(USER_KEY);
    localStorage.removeItem(USER_KEY);

    sessionStorage.removeItem("currentInterviewSessionId");

    window.location.replace("/login.html");
});


// =====================================
// REFRESH WHEN TAB BECOMES VISIBLE
// =====================================

document.addEventListener(
    "visibilitychange",
    () => {

        if (!document.hidden) {

            loadInterviewHistory().catch(error => {
                console.error(
                    "Dashboard visibility refresh error:",
                    error
                );
            });
        }
    }
);


// =====================================
// INITIALIZE DASHBOARD
// =====================================

loadDashboard();




// =====================================
// SIDEBAR NAVIGATION
// =====================================

const appSidebar =
    document.getElementById("appSidebar");

const sidebarToggle =
    document.getElementById("sidebarToggle");

const sidebarOverlay =
    document.getElementById("sidebarOverlay");


function openSidebar() {

    appSidebar.classList.add("sidebar-open");

    sidebarOverlay.classList.add("overlay-active");

    document.body.style.overflow = "hidden";

    sidebarToggle.setAttribute(
        "aria-expanded",
        "true"
    );
}


function closeSidebar() {

    appSidebar.classList.remove("sidebar-open");

    sidebarOverlay.classList.remove("overlay-active");

    document.body.style.overflow = "";

    sidebarToggle.setAttribute(
        "aria-expanded",
        "false"
    );
}


// Open and close button
sidebarToggle.addEventListener("click", () => {

    const isOpen =
        appSidebar.classList.contains("sidebar-open");

    if (isOpen) {
        closeSidebar();
    } else {
        openSidebar();
    }
});


// Close when clicking outside.
sidebarOverlay.addEventListener(
    "click",
    closeSidebar
);


// Close when selecting a navigation link.
document.querySelectorAll(".sidebar-link").forEach(link => {

    link.addEventListener("click", () => {

        closeSidebar();
    });
});


// Close with Escape key.
document.addEventListener("keydown", event => {

    if (event.key === "Escape") {
        closeSidebar();
    }
});


// Highlight current navigation link.
const currentPath = window.location.pathname;
const currentHash = window.location.hash;

document.querySelectorAll(".sidebar-link").forEach(link => {

    const linkUrl = new URL(link.href);

    const isSamePage =
        linkUrl.pathname === currentPath;

    if (!isSamePage) {
        return;
    }

    const isHashLink = linkUrl.hash !== "";

    if (
        (!isHashLink && !currentHash) ||
        (isHashLink && linkUrl.hash === currentHash)
    ) {
        link.classList.add("active");
    } else {
        link.classList.remove("active");
    }
});


// Close sidebar when switching to desktop size.
window.addEventListener("resize", () => {

    if (window.innerWidth > 991) {
        closeSidebar();
    }
});

