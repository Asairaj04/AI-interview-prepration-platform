
const backendStatus = document.getElementById("backendStatus");
const databaseStatus = document.getElementById("databaseStatus");
const message = document.getElementById("message");
const checkButton = document.getElementById("checkButton");

// Update status display
function updateStatus(element, isSuccess) {

    element.textContent = isSuccess
        ? "Connected"
        : "Not Connected";

    element.className = isSuccess
        ? "status success"
        : "status failed";
}

// Check backend connection
async function checkBackend() {

    try {

        const response = await fetch("/api/health");

        if (!response.ok) {
            throw new Error("Backend request failed");
        }

        const data = await response.json();

        updateStatus(backendStatus, data.success);

        return data.success;

    } catch (error) {

        updateStatus(backendStatus, false);

        console.error("Backend error:", error.message);

        return false;
    }
}

// Check MySQL connection
async function checkDatabase() {

    try {

        const response = await fetch("/api/db-test");

        if (!response.ok) {
            throw new Error("Database request failed");
        }

        const data = await response.json();

        updateStatus(databaseStatus, data.success);

        return data.success;

    } catch (error) {

        updateStatus(databaseStatus, false);

        console.error("Database error:", error.message);

        return false;
    }
}

// Check complete system
async function checkSystem() {

    checkButton.disabled = true;
    checkButton.textContent = "Checking...";

    message.textContent = "Checking application connections...";

    const backendConnected = await checkBackend();

    let databaseConnected = false;

    if (backendConnected) {
        databaseConnected = await checkDatabase();
    } else {
        updateStatus(databaseStatus, false);
    }

    if (backendConnected && databaseConnected) {

        message.textContent =
            "Success! Frontend, backend and MySQL are connected.";

    } else {

        message.textContent =
            "Connection problem detected. Check your server and database.";
    }

    checkButton.disabled = false;
    checkButton.textContent = "Check System Status";
}

// Button event
checkButton.addEventListener("click", checkSystem);

// Check automatically when page loads
document.addEventListener("DOMContentLoaded", checkSystem);
