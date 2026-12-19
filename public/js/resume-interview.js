
document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // ELEMENTS
    // ==========================================

    const resumeFile = document.getElementById("resumeFile");
    const uploadArea = document.getElementById("uploadArea");
    const selectedFile = document.getElementById("selectedFile");
    const fileName = document.getElementById("fileName");
    const fileSize = document.getElementById("fileSize");
    const removeFile = document.getElementById("removeFile");

    const uploadError = document.getElementById("uploadError");

    const resumeInterviewForm =
        document.getElementById("resumeInterviewForm");

    const startInterviewBtn =
        document.getElementById("startInterviewBtn");

    const formMessage =
        document.getElementById("formMessage");

    const analysisPlaceholder =
        document.getElementById("analysisPlaceholder");

    const analysisPreview =
        document.getElementById("analysisPreview");

    const educationPreview =
        document.getElementById("educationPreview");

    const skillsPreview =
        document.getElementById("skillsPreview");

    const projectsPreview =
        document.getElementById("projectsPreview");

    const experiencePreview =
        document.getElementById("experiencePreview");

    const resumeTextPreview =
        document.getElementById("resumeTextPreview");

    const interviewType =
        document.getElementById("interviewType");

    const difficulty =
        document.getElementById("difficulty");

    const questionCount =
        document.getElementById("questionCount");


    // ==========================================
    // APPLICATION STATE
    // ==========================================

    let selectedResume = null;
    let extractedResumeText = "";

    // upload -> generate -> completed
    let currentStage = "upload";

    let generatedSessionId = null;

    const MAX_FILE_SIZE = 5 * 1024 * 1024;


    // ==========================================
    // AUTHENTICATION
    // ==========================================

    function getAuthToken() {

        const possibleKeys = [
            "authToken",
            "token",
            "jwtToken"
        ];

        for (const key of possibleKeys) {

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
    // MESSAGES
    // ==========================================

    function showMessage(message, type = "info") {

        formMessage.textContent = message;
        formMessage.style.display = "block";

        formMessage.style.color =
            type === "success"
                ? "#198754"
                : type === "error"
                    ? "#dc3545"
                    : "#555";
    }

    function showUploadError(message) {

        uploadError.textContent = message;
        uploadError.style.display = "block";
    }

    function clearUploadError() {

        uploadError.textContent = "";
        uploadError.style.display = "none";
    }


    // ==========================================
    // FILE VALIDATION
    // ==========================================

    function validateFile(file) {

        if (!file) {
            return "Please select your resume.";
        }

        const extension = file.name
            .split(".")
            .pop()
            .toLowerCase();

        if (!["pdf", "docx"].includes(extension)) {
            return "Only PDF and DOCX files are supported.";
        }

        if (file.size === 0) {
            return "The selected file is empty.";
        }

        if (file.size > MAX_FILE_SIZE) {
            return "Resume size must not exceed 5 MB.";
        }

        return null;
    }


    function formatFileSize(bytes) {

        if (bytes < 1024) {
            return bytes + " bytes";
        }

        if (bytes < 1024 * 1024) {
            return (bytes / 1024).toFixed(2) + " KB";
        }

        return (bytes / (1024 * 1024)).toFixed(2) + " MB";
    }


    // ==========================================
    // BUTTON STATES
    // ==========================================

    function setButtonStage(stage) {

        if (stage === "upload") {

            startInterviewBtn.innerHTML =
                '<i class="bi bi-cloud-arrow-up"></i> Upload Resume & Extract Text';

            startInterviewBtn.disabled = false;

        } else if (stage === "generate") {

            startInterviewBtn.innerHTML =
                '<i class="bi bi-stars"></i> Generate Personalised Interview';

            startInterviewBtn.disabled = false;

        } else if (stage === "completed") {

            startInterviewBtn.innerHTML =
                '<i class="bi bi-check-circle"></i> Interview Generated';

            startInterviewBtn.disabled = true;
        }
    }


    // ==========================================
    // DISPLAY SELECTED FILE
    // ==========================================

    function displaySelectedFile(file) {

        const error = validateFile(file);

        if (error) {

            selectedResume = null;
            resumeFile.value = "";

            selectedFile.classList.add("d-none");

            showUploadError(error);

            return;
        }

        clearUploadError();

        selectedResume = file;

        // A new file requires a new upload.
        extractedResumeText = "";
        generatedSessionId = null;
        currentStage = "upload";

        fileName.textContent = file.name;
        fileSize.textContent = formatFileSize(file.size);

        selectedFile.classList.remove("d-none");

        analysisPreview.classList.add("d-none");
        analysisPlaceholder.classList.remove("d-none");

        setButtonStage("upload");

        showMessage("Resume selected. Ready to upload.");
    }


    resumeFile.addEventListener("change", () => {

        const file = resumeFile.files[0];

        if (file) {
            displaySelectedFile(file);
        }
    });


    // ==========================================
    // REMOVE RESUME
    // ==========================================

    removeFile.addEventListener("click", () => {

        resumeFile.value = "";

        selectedResume = null;
        extractedResumeText = "";
        generatedSessionId = null;

        currentStage = "upload";

        selectedFile.classList.add("d-none");

        analysisPreview.classList.add("d-none");
        analysisPlaceholder.classList.remove("d-none");

        clearUploadError();

        setButtonStage("upload");

        showMessage("Resume removed.");
    });


    // ==========================================
    // DRAG AND DROP
    // ==========================================

    ["dragenter", "dragover"].forEach(eventName => {

        uploadArea.addEventListener(eventName, event => {

            event.preventDefault();

            uploadArea.classList.add("drag-active");
        });
    });


    ["dragleave", "drop"].forEach(eventName => {

        uploadArea.addEventListener(eventName, event => {

            event.preventDefault();

            uploadArea.classList.remove("drag-active");
        });
    });


    uploadArea.addEventListener("drop", event => {

        const file = event.dataTransfer.files[0];

        if (!file) return;

        const transfer = new DataTransfer();

        transfer.items.add(file);

        resumeFile.files = transfer.files;

        displaySelectedFile(file);
    });


    // ==========================================
    // DISPLAY EXTRACTED TEXT
    // ==========================================

    function displayExtractedResume(text) {

        extractedResumeText = text;

        analysisPlaceholder.classList.add("d-none");
        analysisPreview.classList.remove("d-none");

        if (resumeTextPreview) {
            resumeTextPreview.textContent = text;
        }

        if (educationPreview) {
            educationPreview.textContent = "Awaiting Gemini analysis.";
        }

        if (skillsPreview) {
            skillsPreview.textContent = "";
        }

        if (projectsPreview) {
            projectsPreview.textContent = "Awaiting Gemini analysis.";
        }

        if (experiencePreview) {
            experiencePreview.textContent = "Awaiting Gemini analysis.";
        }
    }


    // ==========================================
    // GET JSON RESPONSE
    // ==========================================

    async function getResponseData(response) {

        const data = await response.json();

        if (response.status === 401) {
            throw new Error(
                "Your login session has expired. Please log in again."
            );
        }

        if (!response.ok || !data.success) {
            throw new Error(
                data.message || "The request could not be completed."
            );
        }

        return data;
    }


    // ==========================================
    // STAGE 1: UPLOAD AND EXTRACT RESUME
    // ==========================================

    async function uploadResume() {

        const token = getAuthToken();

        if (!token) {
            throw new Error(
                "Login token not found. Please log in again."
            );
        }

        if (!selectedResume) {
            throw new Error("Please select your resume first.");
        }

        const formData = new FormData();

        formData.append("resume", selectedResume);

        startInterviewBtn.disabled = true;

        startInterviewBtn.innerHTML =
            '<span class="spinner-border spinner-border-sm me-2"></span> Extracting Resume...';

        showMessage("Uploading your resume and extracting text...");

        try {

            const response = await fetch("/api/resume/upload", {

                method: "POST",

                headers: {
                    Authorization: `Bearer ${token}`
                },

                body: formData
            });

            const result = await getResponseData(response);

            if (
                typeof result.extractedText !== "string" ||
                result.extractedText.trim().length < 50
            ) {
                throw new Error(
                    "The resume did not contain enough readable text."
                );
            }

            displayExtractedResume(result.extractedText);

            currentStage = "generate";

            setButtonStage("generate");

            showMessage(
                "Resume extracted successfully. Review your interview settings and generate your interview.",
                "success"
            );

            console.log(
                "Resume extraction completed:",
                result.resume
            );

            console.log(
                "Extracted text length:",
                result.extractedText.length
            );

        } catch (error) {

            setButtonStage("upload");

            throw error;
        }
    }


    // ==========================================
    // STAGE 2: GENERATE PERSONALIZED INTERVIEW
    // ==========================================

    async function generateInterview() {

        const token = getAuthToken();

        if (!token) {
            throw new Error(
                "Login token not found. Please log in again."
            );
        }

        if (!extractedResumeText) {
            throw new Error(
                "Please upload and extract your resume first."
            );
        }

        const configuration = {
            resumeText: extractedResumeText,

            interviewType: interviewType.value,

            difficulty: difficulty.value,

            questionCount: Number(questionCount.value)
        };

        startInterviewBtn.disabled = true;

        startInterviewBtn.innerHTML =
            '<span class="spinner-border spinner-border-sm me-2"></span> Gemini is Generating Questions...';

        showMessage(
            "Gemini is analysing your resume and generating personalised questions. Please keep this page open."
        );

        try {

            const response = await fetch(
                "/api/resume/generate-interview",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },

                    body: JSON.stringify(configuration)
                }
            );

            const result = await getResponseData(response);

            if (!result.sessionId) {
                throw new Error(
                    "Interview generated but no session ID was returned."
                );
            }

            generatedSessionId = result.sessionId;

            sessionStorage.setItem(
                "resumeInterviewSessionId",
                String(generatedSessionId)
            );

            // Display Gemini analysis.
            displayCandidateProfile(result.candidateProfile);

            currentStage = "completed";

            setButtonStage("completed");

            showMessage(
                `Your personalised interview is ready! Session ID: ${generatedSessionId}.`,
                "success"
            );

            console.log(
                "RESUME INTERVIEW GENERATED:",
                result
            );

        } catch (error) {

            currentStage = "generate";

            setButtonStage("generate");

            throw error;
        }
    }


    // ==========================================
    // DISPLAY GEMINI CANDIDATE PROFILE
    // ==========================================

    function displayCandidateProfile(profile) {

        if (!profile) return;

        if (educationPreview) {

            educationPreview.textContent =
                Array.isArray(profile.education) &&
                profile.education.length
                    ? profile.education.map(item =>
                        typeof item === "string"
                            ? item
                            : JSON.stringify(item)
                    ).join(" | ")
                    : "Not specified in resume.";
        }

        if (skillsPreview) {

            skillsPreview.replaceChildren();

            const skills = Array.isArray(profile.technicalSkills)
                ? profile.technicalSkills
                : [];

            if (skills.length === 0) {

                skillsPreview.textContent =
                    "No technical skills identified.";

            } else {

                skills.forEach(skill => {

                    const tag = document.createElement("span");

                    tag.className = "preview-tag";
                    tag.textContent = skill;

                    skillsPreview.appendChild(tag);
                });
            }
        }

        if (projectsPreview) {

            const projects = Array.isArray(profile.projects)
                ? profile.projects
                : [];

            projectsPreview.textContent = projects.length
                ? projects.map(project => project.name).join(", ")
                : "No projects identified.";
        }

        if (experiencePreview) {

            experiencePreview.textContent =
                Array.isArray(profile.experience) &&
                profile.experience.length
                    ? profile.experience.map(item =>
                        typeof item === "string"
                            ? item
                            : JSON.stringify(item)
                    ).join(" | ")
                    : "Not specified in resume.";
        }
    }


    // ==========================================
    // FORM SUBMISSION
    // ==========================================

    resumeInterviewForm.addEventListener("submit", async event => {

        event.preventDefault();

        if (currentStage === "completed") {
            return;
        }

        clearUploadError();

        try {

            if (currentStage === "upload") {

                const validationError =
                    validateFile(selectedResume);

                if (validationError) {
                    throw new Error(validationError);
                }

                await uploadResume();

            } else if (currentStage === "generate") {

                await generateInterview();

            }

        } catch (error) {

            console.error("Resume interview error:", error);

            showMessage(error.message, "error");

            if (currentStage !== "completed") {
                startInterviewBtn.disabled = false;
            }
        }
    });


    // ==========================================
    // MOBILE SIDEBAR
    // ==========================================

    const menuToggle =
        document.getElementById("menuToggle");

    const sidebar =
        document.getElementById("sidebar");

    const sidebarOverlay =
        document.getElementById("sidebarOverlay");

    if (menuToggle && sidebar && sidebarOverlay) {

        function closeSidebar() {
            sidebar.classList.remove("active");
            sidebarOverlay.classList.remove("active");
        }

        menuToggle.addEventListener("click", () => {

            sidebar.classList.toggle("active");
            sidebarOverlay.classList.toggle("active");

        });

        sidebarOverlay.addEventListener("click", closeSidebar);
    }

    // Initial button state.
    setButtonStage("upload");

});
