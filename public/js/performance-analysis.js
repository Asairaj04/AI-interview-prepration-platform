
document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // ELEMENTS
    // ==========================================

    const averageScoreEl = document.getElementById("averageScore");
    const completedInterviewsEl =
        document.getElementById("completedInterviews");
    const strongestTopicEl =
        document.getElementById("strongestTopic");
    const totalAnswersEl =
        document.getElementById("totalAnswers");

    const topicPerformanceBody =
        document.getElementById("topicPerformanceBody");

    const strengthsList =
        document.getElementById("strengthsList");

    const improvementsList =
        document.getElementById("improvementsList");

    const recommendationsList =
        document.getElementById("recommendationsList");

    const analyticsMessage =
        document.getElementById("analyticsMessage");

    const periodFilter =
        document.getElementById("periodFilter");

    const refreshButton =
        document.getElementById("refreshAnalytics");

    const sidebarToggle =
        document.getElementById("sidebarToggle");

    const sidebar =
        document.getElementById("appSidebar");

    const sidebarOverlay =
        document.getElementById("sidebarOverlay");

    const logoutButton =
        document.getElementById("logoutButton");

    const scoreTrendEmpty =
        document.getElementById("scoreTrendEmpty");

    const questionTypeEmpty =
        document.getElementById("questionTypeEmpty");


    // ==========================================
    // CHART INSTANCES
    // ==========================================

    let scoreTrendChart = null;
    let questionTypeChart = null;


    // ==========================================
    // AUTHENTICATION
    // ==========================================

    function getAuthToken() {

        const keys = [
            "authToken",
            "token",
            "jwtToken"
        ];

        for (const key of keys) {

            const token =
                sessionStorage.getItem(key) ||
                localStorage.getItem(key);

            if (token) {
                return token.replace(/^Bearer\s+/i, "").trim();
            }
        }

        return null;
    }


    // ==========================================
    // MESSAGE
    // ==========================================

    function showMessage(message, type = "info") {

        analyticsMessage.textContent = message;

        analyticsMessage.className =
            `alert alert-${type}`;

        analyticsMessage.classList.remove("d-none");
    }

    function hideMessage() {
        analyticsMessage.classList.add("d-none");
    }


    // ==========================================
    // FORMATTERS
    // ==========================================

    function formatPercentage(value) {

        const number = Number(value);

        if (!Number.isFinite(number)) {
            return "--";
        }

        return `${number.toFixed(1)}%`;
    }


    function formatNumber(value) {

        const number = Number(value);

        if (!Number.isFinite(number)) {
            return "--";
        }

        return number.toLocaleString();
    }


    function getScoreClass(score) {

        const value = Number(score);

        if (value >= 75) {
            return "positive";
        }

        if (value < 50) {
            return "negative";
        }

        return "";
    }


    // ==========================================
    // SAFE ELEMENT CREATION
    // ==========================================

    function createElement(tag, className, text) {

        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined && text !== null) {
            element.textContent = String(text);
        }

        return element;
    }


    // ==========================================
    // OVERVIEW CARDS
    // ==========================================

    function renderOverview(overview = {}) {

        averageScoreEl.textContent =
            overview.averageScore === null ||
            overview.averageScore === undefined
                ? "--"
                : formatPercentage(overview.averageScore);

        completedInterviewsEl.textContent =
            formatNumber(overview.completedInterviews);

        strongestTopicEl.textContent =
            overview.strongestTopic || "--";

        totalAnswersEl.textContent =
            formatNumber(overview.totalAnswers);
    }


    // ==========================================
    // HISTORICAL SCORE CHART
    // ==========================================

    function renderScoreTrend(items = []) {

        if (scoreTrendChart) {
            scoreTrendChart.destroy();
            scoreTrendChart = null;
        }

        if (!Array.isArray(items) || items.length === 0) {

            scoreTrendEmpty.classList.remove("d-none");

            return;
        }

        scoreTrendEmpty.classList.add("d-none");

        const labels = items.map(item =>
            item.label || item.date || ""
        );

        const scores = items.map(item =>
            Number(item.score) || 0
        );

        const canvas =
            document.getElementById("scoreTrendChart");

        scoreTrendChart = new Chart(canvas, {

            type: "line",

            data: {
                labels,

                datasets: [{
                    label: "Interview Score (%)",
                    data: scores,
                    borderColor: "#7555d9",
                    backgroundColor: "rgba(117, 85, 217, 0.10)",
                    fill: true,
                    tension: 0.35,
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                scales: {
                    y: {
                        beginAtZero: true,
                        min: 0,
                        max: 100,

                        ticks: {
                            callback: value => `${value}%`
                        }
                    }
                },

                plugins: {
                    legend: {
                        display: false
                    }
                }
            }

        });
    }


    // ==========================================
    // QUESTION-TYPE CHART
    // ==========================================

    function renderQuestionTypePerformance(items = []) {

        if (questionTypeChart) {
            questionTypeChart.destroy();
            questionTypeChart = null;
        }

        if (!Array.isArray(items) || items.length === 0) {

            questionTypeEmpty.classList.remove("d-none");

            return;
        }

        questionTypeEmpty.classList.add("d-none");

        const labels = items.map(item =>
            item.type || "Other"
        );

        const scores = items.map(item =>
            Number(item.averageScore) || 0
        );

        questionTypeChart = new Chart(
            document.getElementById("questionTypeChart"),
            {

                type: "bar",

                data: {
                    labels,

                    datasets: [{
                        label: "Average Score (%)",
                        data: scores,
                        backgroundColor: [
                            "#7555d9",
                            "#4c8ed9",
                            "#22a06b"
                        ],
                        borderRadius: 7
                    }]
                },

                options: {
                    responsive: true,
                    maintainAspectRatio: false,

                    scales: {
                        y: {
                            beginAtZero: true,
                            min: 0,
                            max: 100,

                            ticks: {
                                callback: value => `${value}%`
                            }
                        }
                    },

                    plugins: {
                        legend: {
                            display: false
                        }
                    }
                }

            }
        );
    }


    // ==========================================
    // TOPIC PERFORMANCE TABLE
    // ==========================================

    function renderTopicPerformance(items = []) {

        topicPerformanceBody.replaceChildren();

        if (!Array.isArray(items) || items.length === 0) {

            const row = document.createElement("tr");
            const cell = createElement(
                "td",
                "text-center py-4 text-muted",
                "No topic performance data available."
            );

            cell.colSpan = 4;
            row.appendChild(cell);
            topicPerformanceBody.appendChild(row);

            return;
        }

        items.forEach(item => {

            const row = document.createElement("tr");

            const topicCell = createElement(
                "td",
                "fw-semibold",
                item.topic || "Other"
            );

            const attemptsCell = createElement(
                "td",
                "",
                formatNumber(item.attempts)
            );

            const score = Number(item.averageScore) || 0;

            const scoreCell = createElement(
                "td",
                "performance-score",
                formatPercentage(score)
            );

            const progressCell = document.createElement("td");

            const progress = createElement(
                "div",
                "performance-progress"
            );

            const fill = createElement(
                "div",
                "performance-progress-fill"
            );

            fill.style.width =
                `${Math.min(100, Math.max(0, score))}%`;

            progress.appendChild(fill);
            progressCell.appendChild(progress);

            row.append(
                topicCell,
                attemptsCell,
                scoreCell,
                progressCell
            );

            topicPerformanceBody.appendChild(row);

        });
    }


    // ==========================================
    // STRENGTHS AND IMPROVEMENT LISTS
    // ==========================================

    function renderInsightList(container, items, type) {

        container.replaceChildren();

        if (!Array.isArray(items) || items.length === 0) {

            container.appendChild(
                createElement(
                    "p",
                    "text-muted",
                    "Not enough evaluated answers to identify this yet."
                )
            );

            return;
        }

        items.forEach(item => {

            const title = typeof item === "string"
                ? item
                : item.topic || item.title || "Performance insight";

            const description = typeof item === "string"
                ? ""
                : item.description ||
                  item.reason ||
                  item.detail ||
                  "";

            const wrapper = createElement(
                "div",
                "insight-item"
            );

            const marker = createElement(
                "div",
                `insight-marker ${type}`,
                type === "positive" ? "✓" : "!"
            );

            const content = document.createElement("div");

            content.appendChild(
                createElement("strong", "", title)
            );

            if (description) {
                content.appendChild(
                    createElement("small", "", description)
                );
            }

            wrapper.append(marker, content);

            container.appendChild(wrapper);

        });
    }


    // ==========================================
    // AI RECOMMENDATIONS
    // ==========================================

    function renderRecommendations(items = []) {

        recommendationsList.replaceChildren();

        if (!Array.isArray(items) || items.length === 0) {

            recommendationsList.appendChild(
                createElement(
                    "p",
                    "text-muted",
                    "Complete and evaluate more interviews to receive personalised practice suggestions."
                )
            );

            return;
        }

        items.forEach(item => {

            const message = typeof item === "string"
                ? item
                : item.suggestion ||
                  item.recommendation ||
                  item.description ||
                  "";

            if (!message) return;

            const wrapper = createElement(
                "div",
                "recommendation-item"
            );

            wrapper.appendChild(
                createElement("i", "", "✦")
            );

            wrapper.appendChild(
                createElement("p", "", message)
            );

            recommendationsList.appendChild(wrapper);
        });
    }


    // ==========================================
    // LOAD PERFORMANCE DATA
    // ==========================================

    async function loadPerformance() {

        const token = getAuthToken();

        if (!token) {

            showMessage(
                "Your login session is missing. Please log in again.",
                "warning"
            );

            return;
        }

        refreshButton.disabled = true;
        refreshButton.textContent = "Loading...";

        hideMessage();

        const period = periodFilter.value;

        try {

            const response = await fetch(
                `/api/analytics/performance?period=${encodeURIComponent(period)}`,
                {
                    method: "GET",

                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            let result;

            try {
                result = await response.json();
            } catch {
                throw new Error(
                    "The server returned an invalid response."
                );
            }

            if (response.status === 401) {
                throw new Error(
                    "Your login session has expired. Please log in again."
                );
            }

            if (response.status === 404) {
                throw new Error(
                    "The performance analytics API has not been connected yet. The frontend is ready; the backend analytics endpoint is the next step."
                );
            }

            if (!response.ok || !result.success) {

                throw new Error(
                    result.message ||
                    "Unable to retrieve performance analytics."
                );
            }

            renderOverview(result.overview || {});

            renderScoreTrend(result.scoreTrend || []);

            renderQuestionTypePerformance(
                result.questionTypePerformance || []
            );

            renderTopicPerformance(
                result.topicPerformance || []
            );

            renderInsightList(
                strengthsList,
                result.strengths || [],
                "positive"
            );

            renderInsightList(
                improvementsList,
                result.improvements || [],
                "negative"
            );

            renderRecommendations(
                result.recommendations || []
            );

            if (result.message) {
                showMessage(result.message, "info");
            }

        } catch (error) {

            console.error(
                "Performance analytics error:",
                error
            );

            showMessage(error.message, "warning");

        } finally {

            refreshButton.disabled = false;
            refreshButton.textContent = "Refresh";
        }
    }


    // ==========================================
    // REFRESH AND FILTER
    // ==========================================

    refreshButton.addEventListener(
        "click",
        loadPerformance
    );

    periodFilter.addEventListener(
        "change",
        loadPerformance
    );


    // ==========================================
    // MOBILE SIDEBAR
    // ==========================================

    function closeSidebar() {

        sidebar?.classList.remove("active");
        sidebarOverlay?.classList.remove("active");
    }

    sidebarToggle?.addEventListener("click", () => {

        sidebar?.classList.toggle("active");
        sidebarOverlay?.classList.toggle("active");

    });

    sidebarOverlay?.addEventListener(
        "click",
        closeSidebar
    );


    // ==========================================
    // LOGOUT
    // ==========================================

    logoutButton?.addEventListener("click", () => {

        sessionStorage.clear();
        localStorage.removeItem("authToken");
        localStorage.removeItem("token");
        localStorage.removeItem("jwtToken");

        window.location.href = "/index.html";

    });


    // ==========================================
    // INITIAL LOAD
    // ==========================================

    loadPerformance();

});
