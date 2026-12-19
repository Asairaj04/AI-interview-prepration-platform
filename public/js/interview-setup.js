
// =============================================
// INTERVIEW PREPARATION PLATFORM
// INTERVIEW SETUP WITH AUTOMATIC QUESTION GENERATION
// =============================================

const API_BASE = "/api";
const TOKEN_KEY = "authToken";

const $ = id => document.getElementById(id);


// =====================================================
// 1. HTML ELEMENTS
// =====================================================

const form = $("interviewSetupForm");
const message = $("setupMessage");
const createButton = $("createInterviewButton");

const domainSelect = $("jobDomain");
const roleSelect = $("jobRole");

const customRoleCheckbox = $("useCustomRole");
const customRoleContainer = $("customRoleContainer");
const customRoleInput = $("customRole");

const technologyGroups = $("technologyGroups");
const technologyCount = $("technologyCount");

const customTechnologyInput = $("customTechnology");
const customTechnologyList = $("customTechnologyList");

const customQuestionInput = $("customQuestionInput");
const customQuestionList = $("customQuestionList");
const customQuestionCount = $("customQuestionCount");

const roundSelect = $("interviewRound");
const difficultySelect = $("difficulty");
const questionCountSelect = $("totalQuestions");

const createdSession = $("createdSession");
const createdSessionId = $("createdSessionId");


// =====================================================
// 2. VALIDATE REQUIRED HTML ELEMENTS
// =====================================================

const requiredElements = {
    form,
    message,
    createButton,
    domainSelect,
    roleSelect,
    customRoleCheckbox,
    customRoleContainer,
    customRoleInput,
    technologyGroups,
    technologyCount,
    customTechnologyInput,
    customTechnologyList,
    customQuestionInput,
    customQuestionList,
    customQuestionCount,
    roundSelect,
    difficultySelect,
    questionCountSelect,
    createdSession,
    createdSessionId
};

const missingElements = Object.entries(requiredElements)
    .filter(([, element]) => !element)
    .map(([name]) => name);

if (missingElements.length > 0) {

    console.error(
        "Interview setup HTML elements are missing:",
        missingElements
    );

    throw new Error(
        "Missing setup HTML elements: " + missingElements.join(", ")
    );
}


// =====================================================
// 3. DATABASE ROLE IDS
// These IDs must match your job_roles table.
// =====================================================

const DATABASE_ROLE_IDS = {
    "Frontend Developer": 1,
    "Backend Developer": 2,
    "Full Stack Developer": 3,
    "Java Developer": 4,
    "Python Developer": 5
};


// =====================================================
// 4. JOB ROLE AND TECHNOLOGY CATALOG
// =====================================================

const CATALOG = {

    web: {
        roles: [
            "Frontend Developer",
            "Backend Developer",
            "Full Stack Developer",
            "Web Developer",
            "UI Developer",
            "PHP Developer",
            "WordPress Developer",
            "React Developer",
            "Angular Developer",
            "Vue.js Developer",
            "Node.js Developer",
            "Web Application Developer"
        ],
        groups: {
            "Frontend Development": [
                "HTML", "CSS", "JavaScript", "TypeScript",
                "React.js", "Angular", "Vue.js", "Next.js",
                "Nuxt.js", "Bootstrap", "Tailwind CSS",
                "Material UI", "jQuery"
            ],
            "Backend Development": [
                "Node.js", "Express.js", "Java", "Spring Boot",
                "Python", "Django", "Flask", "PHP",
                "Laravel", "ASP.NET Core", "C#"
            ],
            "Databases and APIs": [
                "MySQL", "PostgreSQL", "MongoDB", "Redis",
                "REST API", "GraphQL", "Firebase"
            ],
            "Tools": [
                "Git", "GitHub", "Postman", "Docker",
                "Webpack", "Vite", "npm"
            ]
        }
    },

    mobile: {
        roles: [
            "Android Developer",
            "iOS Developer",
            "Flutter Developer",
            "React Native Developer",
            "Mobile Application Developer",
            "Mobile UI Developer",
            "Kotlin Developer",
            "Swift Developer"
        ],
        groups: {
            "Mobile Development": [
                "Android", "Kotlin", "Java", "Swift",
                "SwiftUI", "Flutter", "Dart",
                "React Native", "Ionic", "Xamarin"
            ],
            "Backend and Services": [
                "Firebase", "Node.js", "Express.js",
                "REST API", "GraphQL", "Supabase"
            ],
            "Tools": [
                "Android Studio", "Xcode", "Git",
                "GitHub", "Postman", "Jenkins"
            ]
        }
    },

    devops: {
        roles: [
            "DevOps Engineer",
            "Cloud Engineer",
            "Site Reliability Engineer",
            "Build and Release Engineer",
            "CI/CD Engineer",
            "Platform Engineer",
            "Infrastructure Engineer",
            "Kubernetes Administrator",
            "AWS Cloud Engineer",
            "Azure Cloud Engineer",
            "Linux System Engineer"
        ],
        groups: {
            "CI/CD and Automation": [
                "Jenkins", "GitHub Actions", "GitLab CI/CD",
                "Azure DevOps", "CircleCI", "Argo CD",
                "Ansible", "Terraform"
            ],
            "Containers and Orchestration": [
                "Docker", "Kubernetes", "Helm",
                "Podman", "OpenShift"
            ],
            "Cloud Platforms": [
                "AWS", "Microsoft Azure", "Google Cloud Platform",
                "AWS EC2", "AWS S3", "AWS Lambda",
                "Azure Virtual Machines"
            ],
            "Operating Systems and Scripting": [
                "Linux", "Ubuntu", "Red Hat",
                "Bash", "PowerShell", "Python"
            ],
            "Monitoring and Version Control": [
                "Prometheus", "Grafana", "ELK Stack",
                "Git", "GitHub", "GitLab"
            ]
        }
    },

    data: {
        roles: [
            "Data Analyst",
            "Data Scientist",
            "Business Intelligence Analyst",
            "Data Engineer",
            "Business Analyst",
            "Power BI Developer",
            "Tableau Developer",
            "Data Visualization Engineer",
            "ETL Developer"
        ],
        groups: {
            "Programming and Analysis": [
                "Python", "R", "SQL", "Pandas",
                "NumPy", "Jupyter Notebook"
            ],
            "Data Visualization": [
                "Power BI", "Tableau", "Excel",
                "Matplotlib", "Seaborn", "Looker"
            ],
            "Big Data and Processing": [
                "Apache Spark", "Hadoop", "Kafka",
                "Hive", "Airflow", "Databricks"
            ],
            "Databases and Cloud": [
                "MySQL", "PostgreSQL", "MongoDB",
                "Snowflake", "BigQuery", "AWS",
                "Azure", "Google Cloud"
            ]
        }
    },

    ai: {
        roles: [
            "AI Engineer",
            "Machine Learning Engineer",
            "Deep Learning Engineer",
            "NLP Engineer",
            "Computer Vision Engineer",
            "Generative AI Developer",
            "AI Application Developer",
            "MLOps Engineer",
            "Prompt Engineer",
            "Research Engineer"
        ],
        groups: {
            "Programming and ML": [
                "Python", "R", "Scikit-learn",
                "TensorFlow", "PyTorch", "Keras",
                "XGBoost", "LightGBM"
            ],
            "AI and Deep Learning": [
                "Machine Learning", "Deep Learning",
                "Natural Language Processing",
                "Computer Vision", "OpenCV",
                "Hugging Face", "Transformers"
            ],
            "Generative AI": [
                "Generative AI", "LLMs", "Prompt Engineering",
                "RAG", "LangChain", "LlamaIndex",
                "Vector Databases", "Gemini API", "OpenAI API"
            ],
            "Data and Deployment": [
                "Pandas", "NumPy", "MLflow",
                "Docker", "FastAPI", "Flask",
                "AWS", "Azure"
            ]
        }
    },

    cybersecurity: {
        roles: [
            "Cybersecurity Analyst",
            "Security Analyst",
            "SOC Analyst",
            "Penetration Tester",
            "Ethical Hacking Professional",
            "Application Security Engineer",
            "Cloud Security Engineer",
            "Information Security Analyst",
            "Security Operations Engineer",
            "GRC Analyst"
        ],
        groups: {
            "Security Fundamentals": [
                "Network Security", "Information Security",
                "Application Security", "Cloud Security",
                "Identity and Access Management"
            ],
            "Security Tools": [
                "Wireshark", "Nmap", "Burp Suite",
                "Metasploit", "Splunk", "Nessus",
                "Microsoft Sentinel"
            ],
            "Systems and Cloud": [
                "Linux", "Windows Server", "AWS Security",
                "Azure Security", "Active Directory"
            ],
            "Programming and Standards": [
                "Python", "Bash", "PowerShell",
                "OWASP", "ISO 27001", "SIEM"
            ]
        }
    },

    testing: {
        roles: [
            "Software Test Engineer",
            "Manual Testing Engineer",
            "Automation Test Engineer",
            "QA Engineer",
            "Performance Test Engineer",
            "Selenium Tester",
            "API Test Engineer",
            "SDET",
            "Mobile Application Tester"
        ],
        groups: {
            "Testing Fundamentals": [
                "Manual Testing", "Functional Testing",
                "Regression Testing", "Smoke Testing",
                "Integration Testing", "UAT"
            ],
            "Automation": [
                "Selenium", "Playwright", "Cypress",
                "Appium", "TestNG", "JUnit",
                "Cucumber", "Robot Framework"
            ],
            "API and Performance": [
                "Postman", "REST Assured", "JMeter",
                "LoadRunner", "k6", "SoapUI"
            ],
            "Programming and Tools": [
                "Java", "Python", "JavaScript",
                "Git", "Jira", "Jenkins"
            ]
        }
    },

    database: {
        roles: [
            "Database Administrator",
            "SQL Developer",
            "Database Developer",
            "Database Engineer",
            "Oracle DBA",
            "MySQL DBA",
            "Database Architect",
            "Data Warehouse Developer"
        ],
        groups: {
            "Relational Databases": [
                "MySQL", "PostgreSQL", "Oracle Database",
                "Microsoft SQL Server", "MariaDB"
            ],
            "NoSQL and Caching": [
                "MongoDB", "Cassandra", "Redis",
                "DynamoDB", "CouchDB"
            ],
            "Data Warehousing": [
                "Snowflake", "Amazon Redshift",
                "Google BigQuery", "Teradata"
            ],
            "Database Tools": [
                "SQL", "PL/SQL", "SSMS",
                "MySQL Workbench", "Oracle SQL Developer",
                "Database Backup and Recovery"
            ]
        }
    },

    networking: {
        roles: [
            "Network Engineer",
            "Network Administrator",
            "System Administrator",
            "Linux Administrator",
            "Windows Administrator",
            "Network Security Engineer",
            "Cloud Network Engineer",
            "IT Infrastructure Engineer"
        ],
        groups: {
            "Networking": [
                "TCP/IP", "DNS", "DHCP", "HTTP",
                "HTTPS", "VPN", "VLAN", "Routing",
                "Switching", "Firewalls"
            ],
            "Operating Systems": [
                "Linux", "Ubuntu", "Red Hat",
                "Windows Server", "Active Directory"
            ],
            "Cloud and Virtualization": [
                "AWS Networking", "Azure Networking",
                "VMware", "VirtualBox", "Hyper-V"
            ],
            "Monitoring and Tools": [
                "Wireshark", "Cisco Packet Tracer",
                "Nagios", "Zabbix", "SolarWinds"
            ]
        }
    },

    software: {
        roles: [
            "Software Developer",
            "Software Engineer",
            "Java Developer",
            "Python Developer",
            "C++ Developer",
            "C# Developer",
            "Application Developer",
            "API Developer",
            "Embedded Software Engineer"
        ],
        groups: {
            "Programming Languages": [
                "Java", "Python", "C", "C++",
                "C#", "JavaScript", "TypeScript",
                "Go", "Ruby", "PHP"
            ],
            "Frameworks": [
                "Spring Boot", "Django", "Flask",
                "ASP.NET Core", "Express.js",
                "FastAPI", "Ruby on Rails"
            ],
            "Databases": [
                "MySQL", "PostgreSQL", "MongoDB",
                "Oracle Database", "Redis"
            ],
            "Development Tools": [
                "Git", "GitHub", "Docker",
                "Postman", "Maven", "Gradle"
            ]
        }
    },

    uiux: {
        roles: [
            "UI Designer",
            "UX Designer",
            "UI/UX Designer",
            "Product Designer",
            "Interaction Designer",
            "Visual Designer",
            "UX Researcher",
            "Web Designer"
        ],
        groups: {
            "Design Tools": [
                "Figma", "Adobe XD", "Sketch",
                "Adobe Photoshop", "Adobe Illustrator",
                "Canva", "InVision"
            ],
            "Design Concepts": [
                "Wireframing", "Prototyping",
                "Design Systems", "User Research",
                "Usability Testing", "Responsive Design"
            ],
            "Frontend Basics": [
                "HTML", "CSS", "JavaScript",
                "Bootstrap", "Tailwind CSS"
            ]
        }
    },

    erp: {
        roles: [
            "SAP ABAP Developer",
            "SAP Functional Consultant",
            "SAP Basis Administrator",
            "Salesforce Developer",
            "Salesforce Administrator",
            "Oracle ERP Consultant",
            "ServiceNow Developer",
            "Microsoft Dynamics Developer"
        ],
        groups: {
            "ERP Platforms": [
                "SAP", "SAP S/4HANA", "Oracle ERP",
                "Microsoft Dynamics 365", "Odoo"
            ],
            "Enterprise Platforms": [
                "Salesforce", "ServiceNow",
                "Workday", "SharePoint"
            ],
            "Development and Query": [
                "ABAP", "Apex", "SOQL",
                "JavaScript", "SQL", "Python"
            ]
        }
    }
};


// =====================================================
// 5. STATE
// =====================================================

let customTechnologies = [];
let customQuestions = [];


// =====================================================
// 6. AUTHENTICATION
// =====================================================

function getToken() {

    return sessionStorage.getItem(TOKEN_KEY) ||
        localStorage.getItem(TOKEN_KEY);
}


function redirectToLogin() {

    sessionStorage.removeItem("authToken");
    localStorage.removeItem("authToken");

    sessionStorage.removeItem("authUser");
    localStorage.removeItem("authUser");

    window.location.replace("/login.html");
}


async function apiRequest(endpoint, options = {}) {

    const token = getToken();

    if (!token) {

        redirectToLogin();

        throw new Error("Please log in to continue.");
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,

        headers: {
            "Accept": "application/json",
            "Authorization": `Bearer ${token}`,
            ...(options.headers || {})
        }
    });

    const data = await response.json().catch(() => null);

    if (response.status === 401) {

        redirectToLogin();

        throw new Error("Your login session has expired.");
    }

    if (!response.ok || !data || data.success !== true) {

        throw new Error(
            data?.message || "Request failed."
        );
    }

    return data;
}


// =====================================================
// 7. MESSAGES
// =====================================================

function showMessage(text, type = "danger") {

    message.textContent = text;

    message.className = `alert alert-${type}`;
}


function hideMessage() {

    message.textContent = "";

    message.className = "alert d-none";
}


// =====================================================
// 8. DOMAIN AND ROLE SELECTION
// =====================================================

function loadRoles() {

    const domain = domainSelect.value;

    roleSelect.innerHTML = "";

    if (!domain || !CATALOG[domain]) {

        roleSelect.disabled = true;

        roleSelect.innerHTML =
            '<option value="">First select a job domain</option>';

        technologyGroups.innerHTML =
            '<p class="text-muted small">Select a job domain first.</p>';

        updateTechnologyCount();
        updateSummary();

        return;
    }

    roleSelect.disabled = false;

    roleSelect.innerHTML =
        '<option value="">Select a job role</option>';

    CATALOG[domain].roles.forEach(role => {

        const option = document.createElement("option");

        option.value = role;
        option.textContent = role;

        roleSelect.appendChild(option);
    });

    loadTechnologies();
    updateSummary();
}


domainSelect.addEventListener("change", () => {

    customRoleCheckbox.checked = false;

    customRoleContainer.classList.add("d-none");

    customRoleInput.value = "";

    roleSelect.required = true;
    customRoleInput.required = false;

    loadRoles();
});


customRoleCheckbox.addEventListener("change", () => {

    const enabled = customRoleCheckbox.checked;

    customRoleContainer.classList.toggle(
        "d-none",
        !enabled
    );

    roleSelect.disabled = enabled || !domainSelect.value;
    roleSelect.required = !enabled;

    customRoleInput.required = enabled;

    if (enabled) {
        roleSelect.value = "";
    } else {
        customRoleInput.value = "";
    }

    updateSummary();
});


// =====================================================
// 9. TECHNOLOGY CATALOG
// =====================================================

function getSelectedTechnologies() {

    const checked = Array.from(
        document.querySelectorAll(".technology-checkbox:checked")
    ).map(input => input.value);

    return [
        ...new Set([
            ...checked,
            ...customTechnologies
        ])
    ];
}


function loadTechnologies() {

    const domain = domainSelect.value;

    technologyGroups.innerHTML = "";

    if (!domain || !CATALOG[domain]) {

        technologyGroups.innerHTML =
            '<p class="text-muted small">Select a job domain first.</p>';

        updateTechnologyCount();

        return;
    }

    Object.entries(CATALOG[domain].groups).forEach(
        ([groupName, technologyList]) => {

            const section = document.createElement("div");

            section.className = "technology-category";

            const heading = document.createElement("h3");

            heading.className = "technology-category-title";
            heading.textContent = groupName;

            const grid = document.createElement("div");

            grid.className = "technology-grid";

            technologyList.forEach(technology => {

                const id = `technology-${technology
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")}`;

                const label = document.createElement("label");

                label.className = "technology-option";
                label.htmlFor = id;

                const checkbox = document.createElement("input");

                checkbox.type = "checkbox";
                checkbox.className =
                    "form-check-input technology-checkbox";

                checkbox.id = id;
                checkbox.value = technology;

                checkbox.addEventListener("change", () => {

                    if (getSelectedTechnologies().length > 30) {

                        checkbox.checked = false;

                        showMessage(
                            "You can select a maximum of 30 technologies.",
                            "warning"
                        );
                    }

                    updateTechnologyCount();
                    updateSummary();
                });

                const text = document.createElement("span");

                text.textContent = technology;

                label.append(checkbox, text);

                grid.appendChild(label);
            });

            section.append(heading, grid);

            technologyGroups.appendChild(section);
        }
    );

    updateTechnologyCount();
}


// =====================================================
// 10. ADD CUSTOM TECHNOLOGY
// =====================================================

$("addTechnologyButton").addEventListener("click", () => {

    const technology = customTechnologyInput.value.trim();

    if (!technology) {

        showMessage(
            "Enter a technology name first.",
            "warning"
        );

        return;
    }

    if (technology.length > 60) {

        showMessage(
            "Technology name cannot exceed 60 characters.",
            "warning"
        );

        return;
    }

    const selected = getSelectedTechnologies();

    if (
        selected.some(
            item => item.toLowerCase() === technology.toLowerCase()
        )
    ) {

        showMessage(
            "This technology is already selected.",
            "warning"
        );

        return;
    }

    if (selected.length >= 30) {

        showMessage(
            "You can select a maximum of 30 technologies.",
            "warning"
        );

        return;
    }

    customTechnologies.push(technology);

    customTechnologyInput.value = "";

    renderCustomTechnologies();

    updateTechnologyCount();
    updateSummary();

    hideMessage();
});


function renderCustomTechnologies() {

    customTechnologyList.innerHTML = "";

    customTechnologies.forEach((technology, index) => {

        const chip = document.createElement("span");

        chip.className = "custom-chip";

        const text = document.createElement("span");

        text.textContent = technology;

        const remove = document.createElement("button");

        remove.type = "button";
        remove.textContent = "×";

        remove.setAttribute(
            "aria-label",
            `Remove ${technology}`
        );

        remove.addEventListener("click", () => {

            customTechnologies.splice(index, 1);

            renderCustomTechnologies();

            updateTechnologyCount();
            updateSummary();
        });

        chip.append(text, remove);

        customTechnologyList.appendChild(chip);
    });
}


function updateTechnologyCount() {

    technologyCount.textContent =
        `${getSelectedTechnologies().length} technologies selected`;
}


// =====================================================
// 11. CUSTOM QUESTIONS
// =====================================================

$("addQuestionButton").addEventListener("click", () => {

    const question = customQuestionInput.value.trim();

    if (!question) {

        showMessage(
            "Enter a custom question first.",
            "warning"
        );

        return;
    }

    if (question.length < 5 || question.length > 1000) {

        showMessage(
            "A custom question must contain 5 to 1000 characters.",
            "warning"
        );

        return;
    }

    if (customQuestions.length >= 10) {

        showMessage(
            "You can add a maximum of 10 custom questions.",
            "warning"
        );

        return;
    }

    if (
        customQuestions.some(
            item => item.toLowerCase() === question.toLowerCase()
        )
    ) {

        showMessage(
            "This question has already been added.",
            "warning"
        );

        return;
    }

    customQuestions.push(question);

    customQuestionInput.value = "";

    renderCustomQuestions();

    updateSummary();

    hideMessage();
});


function renderCustomQuestions() {

    customQuestionList.innerHTML = "";

    if (customQuestions.length === 0) {

        customQuestionList.innerHTML =
            '<p class="text-muted small mb-0">No custom questions added.</p>';
    }

    customQuestions.forEach((question, index) => {

        const item = document.createElement("div");

        item.className = "custom-question-item";

        const text = document.createElement("p");

        text.textContent = `${index + 1}. ${question}`;

        const remove = document.createElement("button");

        remove.type = "button";
        remove.className = "btn btn-sm btn-outline-danger";
        remove.textContent = "Remove";

        remove.addEventListener("click", () => {

            customQuestions.splice(index, 1);

            renderCustomQuestions();

            updateSummary();
        });

        item.append(text, remove);

        customQuestionList.appendChild(item);
    });

    customQuestionCount.textContent =
        `${customQuestions.length} of 10 custom questions added`;
}


// =====================================================
// 12. SUMMARY
// =====================================================

function updateSummary() {

    const domainOption = domainSelect.selectedOptions[0];

    $("summaryDomain").textContent =
        domainSelect.value
            ? domainOption.textContent
            : "Not selected";

    const role = customRoleCheckbox.checked
        ? customRoleInput.value.trim()
        : roleSelect.value;

    $("summaryRole").textContent =
        role || "Not selected";

    $("summaryTechnologies").textContent =
        `${getSelectedTechnologies().length} selected`;

    $("summaryRound").textContent =
        roundSelect.value || "Not selected";

    $("summaryDifficulty").textContent =
        difficultySelect.value || "Not selected";

    $("summaryQuestions").textContent =
        questionCountSelect.value;

    $("summaryCustomQuestions").textContent =
        customQuestions.length;
}


[
    roleSelect,
    customRoleInput,
    roundSelect,
    difficultySelect,
    questionCountSelect
].forEach(element => {

    element.addEventListener("change", updateSummary);

    element.addEventListener("input", updateSummary);
});


// =====================================================
// 13. CREATE INTERVIEW SESSION
// Only one API request is made.
// The backend starts Gemini automatically.
// =====================================================

form.addEventListener("submit", async event => {

    event.preventDefault();

    hideMessage();

    if (createButton.disabled) {
        return;
    }

    const domain = domainSelect.value;

    const useCustomRole = customRoleCheckbox.checked;

    const roleName = useCustomRole
        ? customRoleInput.value.trim()
        : roleSelect.value;

    const selectedTechnologies = getSelectedTechnologies();

    const interviewRound = roundSelect.value;

    const difficulty = difficultySelect.value;

    const totalQuestions = Number(questionCountSelect.value);


    // Validate domain.
    if (!domain || !CATALOG[domain]) {

        showMessage("Please select a job domain.");

        return;
    }

    // Validate role.
    if (
        !roleName ||
        roleName.length < 2 ||
        roleName.length > 150
    ) {

        showMessage("Please select or enter a valid job role.");

        return;
    }

    // Validate technologies.
    if (selectedTechnologies.length === 0) {

        showMessage("Please select at least one technology.");

        return;
    }

    if (selectedTechnologies.length > 30) {

        showMessage("You can select a maximum of 30 technologies.");

        return;
    }

    // Validate round.
    if (!["technical", "hr", "coding", "mixed"].includes(interviewRound)) {

        showMessage("Please select a valid interview round.");

        return;
    }

    // Validate difficulty.
    if (!["easy", "medium", "hard"].includes(difficulty)) {

        showMessage("Please select a valid difficulty.");

        return;
    }

    // Validate total questions.
    if (![5, 10, 15, 20].includes(totalQuestions)) {

        showMessage("Please select a valid question count.");

        return;
    }

    // Custom questions cannot exceed total requested questions.
    if (customQuestions.length > totalQuestions) {

        showMessage(
            "Custom questions cannot exceed the total question count."
        );

        return;
    }

    // Use existing database role IDs where available.
    const jobRoleId =
        DATABASE_ROLE_IDS[roleName] || null;

    const customRole =
        jobRoleId ? null : roleName;

    const requestBody = {
        jobRoleId,
        customRole,
        jobDomain: domain,
        technologies: selectedTechnologies,
        interviewRound,
        difficulty,
        totalQuestions,
        customQuestions
    };

    createButton.disabled = true;

    createButton.textContent = "Creating Interview...";

    try {

        // The backend creates the session and starts Gemini.
        // Do not call /interviews/:id/generate here.

        const data = await apiRequest("/interviews", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify(requestBody)
        });

        if (!data.sessionId) {

            throw new Error(
                "The API did not return a session ID."
            );
        }

        const sessionId = Number(data.sessionId);

        sessionStorage.setItem(
            "currentInterviewSessionId",
            String(sessionId)
        );

        createdSessionId.textContent = sessionId;

        createdSession.classList.remove("d-none");

        // Show generation status.
        let generationStatus =
            $("generationStatus");

        if (!generationStatus) {

            generationStatus = document.createElement("p");

            generationStatus.id = "generationStatus";

            generationStatus.className =
                "alert alert-warning mt-3";

            createdSession.appendChild(generationStatus);
        }

        generationStatus.textContent =
            "Your interview session has been created. Gemini is now generating your questions. Check your dashboard for the latest status.";

        // Add dashboard link.
        let dashboardLink =
            $("viewDashboardAfterCreate");

        if (!dashboardLink) {

            dashboardLink = document.createElement("a");

            dashboardLink.id =
                "viewDashboardAfterCreate";

            dashboardLink.href = "/dashboard.html";

            dashboardLink.className =
                "btn btn-primary mt-2";

            dashboardLink.textContent =
                "View Dashboard Status";

            createdSession.appendChild(dashboardLink);
        }

        showMessage(
            `Session ${sessionId} created successfully. Question generation has started.`,
            "success"
        );

        createButton.textContent =
            "Session Created - Questions Generating";

        createdSession.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

    } catch (error) {

        console.error("Create interview error:", error);

        showMessage(error.message);

        createButton.disabled = false;

        createButton.textContent =
            "Create Interview Session";
    }

});


// =====================================================
// 14. LOGOUT
// =====================================================

$("setupLogoutButton").addEventListener("click", () => {

    sessionStorage.removeItem("authToken");
    localStorage.removeItem("authToken");

    sessionStorage.removeItem("authUser");
    localStorage.removeItem("authUser");

    sessionStorage.removeItem("currentInterviewSessionId");

    window.location.replace("/login.html");
});


// =====================================================
// 15. INITIALIZE
// =====================================================

function initializePage() {

    if (!getToken()) {

        redirectToLogin();

        return;
    }

    loadRoles();

    renderCustomTechnologies();

    renderCustomQuestions();

    updateSummary();

}

initializePage();
