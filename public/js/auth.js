
// =====================================
// INTERVIEW PREPARATION PLATFORM
// Authentication JavaScript
// =====================================

const API_BASE = "/api/auth";

const TOKEN_KEY = "authToken";
const USER_KEY = "authUser";

// Get forms and message element
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const authMessage = document.getElementById("authMessage");

// Display success or error messages
function showMessage(message, type) {

    authMessage.textContent = message;

    authMessage.className = `alert alert-${type}`;

}

// Hide message
function hideMessage() {

    authMessage.textContent = "";
    authMessage.className = "alert d-none";

}

// Manage button loading state
function setButtonLoading(button, loading, loadingText) {

    if (loading) {

        button.dataset.originalText = button.textContent;
        button.disabled = true;
        button.textContent = loadingText;

    } else {

        button.disabled = false;

        button.textContent =
            button.dataset.originalText || "Submit";

    }

}

// Send JSON request
async function sendRequest(endpoint, body) {

    const response = await fetch(`${API_BASE}/${endpoint}`, {

        method: "POST",

        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },

        body: JSON.stringify(body)

    });

    const data = await response.json().catch(() => null);

    if (!response.ok || !data || data.success !== true) {

        throw new Error(
            data?.message || "Something went wrong. Please try again."
        );

    }

    return data;

}

// Verify token using GET /api/auth/me
async function verifyUser(token) {

    const response = await fetch(`${API_BASE}/me`, {

        method: "GET",

        headers: {
            "Accept": "application/json",
            "Authorization": `Bearer ${token}`
        }

    });

    const data = await response.json().catch(() => null);

    if (!response.ok || !data || data.success !== true) {

        throw new Error(
            data?.message || "Unable to verify your login session."
        );

    }

    return data.user;

}

// Save authenticated session
async function saveSession(authData) {

    if (!authData.token || !authData.user) {

        throw new Error("Authentication response is incomplete.");

    }

    // Store token temporarily in this browser tab
    sessionStorage.setItem(TOKEN_KEY, authData.token);

    try {

        // Confirm the token works with the protected API
        const verifiedUser = await verifyUser(authData.token);

        sessionStorage.setItem(
            USER_KEY,
            JSON.stringify(verifiedUser)
        );

        return verifiedUser;

    } catch (error) {

        // Do not keep an invalid session
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(USER_KEY);

        throw error;

    }

}

// =====================================
// USER REGISTRATION
// =====================================

if (registerForm) {

    registerForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        hideMessage();

        if (!registerForm.reportValidity()) {
            return;
        }

        const fullName =
            document.getElementById("fullName").value.trim();

        const email =
            document.getElementById("email").value.trim().toLowerCase();

        const password =
            document.getElementById("password").value;

        const confirmPassword =
            document.getElementById("confirmPassword").value;

        const registerButton =
            document.getElementById("registerButton");

        // Validate full name
        if (fullName.length < 2 || fullName.length > 100) {

            showMessage(
                "Full name must contain 2 to 100 characters.",
                "danger"
            );

            return;
        }

        // Validate password length
        if (password.length < 8 || password.length > 72) {

            showMessage(
                "Password must contain 8 to 72 characters.",
                "danger"
            );

            return;
        }

        // Confirm password
        if (password !== confirmPassword) {

            showMessage(
                "Password and confirm password do not match.",
                "danger"
            );

            return;
        }

        setButtonLoading(
            registerButton,
            true,
            "Creating Account..."
        );

        try {

            // Call registration API
            const data = await sendRequest("register", {

                fullName,
                email,
                password

            });

            // Save token and verify user
            await saveSession(data);

                window.location.replace("/dashboard.html");
                return;

            

        } catch (error) {

            console.error("Registration error:", error);

            showMessage(
                error.message,
                "danger"
            );

        } finally {

            setButtonLoading(
                registerButton,
                false
            );

        }

    });

}

// =====================================
// USER LOGIN
// =====================================

if (loginForm) {

    loginForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        hideMessage();

        if (!loginForm.reportValidity()) {
            return;
        }

        const email =
            document.getElementById("email").value.trim().toLowerCase();

        const password =
            document.getElementById("password").value;

        const loginButton =
            document.getElementById("loginButton");

        setButtonLoading(
            loginButton,
            true,
            "Logging In..."
        );

        try {

            // Call login API
            const data = await sendRequest("login", {

                email,
                password

            });

            // Save token and verify current user
            await saveSession(data);

            window.location.replace("/dashboard.html");
            return;

           

        } catch (error) {

            console.error("Login error:", error);

            showMessage(
                error.message,
                "danger"
            );

        } finally {

            setButtonLoading(
                loginButton,
                false
            );

        }

    });

}

// =====================================
// LOGOUT
// =====================================

function logoutUser() {

    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);

    window.location.href = "/login.html";

}

// Make logout available to other frontend files
window.logoutUser = logoutUser;


