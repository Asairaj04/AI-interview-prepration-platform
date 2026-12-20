
const bcrypt = require("bcryptjs");
const db = require("../config/db");

// Get authenticated user ID
const getUserId = (req) => {
    const id = req.user?.userId;

    if (!id) {
        throw Object.assign(
            new Error("Authentication required."),
            { status: 401 }
        );
    }

    return id;
};

// GET /api/settings/account
exports.getAccount = async (req, res, next) => {
    try {
        const id = getUserId(req);

        const [users] = await db.execute(
            `SELECT user_id, full_name, email, created_at
             FROM users
             WHERE user_id = ?
             LIMIT 1`,
            [id]
        );

        if (!users.length) {
            return res.status(404).json({
                success: false,
                message: "Account not found."
            });
        }

        return res.json({
            success: true,
            user: users[0]
        });

    } catch (error) {
        next(error);
    }
};


// PUT /api/settings/account
exports.updateAccount = async (req, res, next) => {
    try {
        const id = getUserId(req);

        const fullName = String(req.body.fullName || "").trim();
        const email = String(req.body.email || "").trim().toLowerCase();

        if (!fullName || fullName.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid full name."
            });
        }

        if (
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            email.length > 190
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid email address."
            });
        }

        const [existing] = await db.execute(
            `SELECT user_id
             FROM users
             WHERE email = ? AND user_id <> ?
             LIMIT 1`,
            [email, id]
        );

        if (existing.length) {
            return res.status(409).json({
                success: false,
                message: "This email address is already registered."
            });
        }

        await db.execute(
            `UPDATE users
             SET full_name = ?, email = ?
             WHERE user_id = ?`,
            [fullName, email, id]
        );

        return res.json({
            success: true,
            message: "Account information updated successfully."
        });

    } catch (error) {

        // Also handle a duplicate-email race condition.
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "This email address is already registered."
            });
        }

        next(error);
    }
};


// PUT /api/settings/password
exports.updatePassword = async (req, res, next) => {
    try {
        const id = getUserId(req);

        const currentPassword = String(
            req.body.currentPassword || ""
        );

        const newPassword = String(
            req.body.newPassword || ""
        );

        if (!currentPassword) {
            return res.status(400).json({
                success: false,
                message: "Current password is required."
            });
        }

        if (newPassword.length < 8 || newPassword.length > 128) {
            return res.status(400).json({
                success: false,
                message: "New password must contain 8 to 128 characters."
            });
        }

        if (currentPassword === newPassword) {
            return res.status(400).json({
                success: false,
                message: "New password must be different from the current password."
            });
        }

        const [users] = await db.execute(
            `SELECT password
             FROM users
             WHERE user_id = ?
             LIMIT 1`,
            [id]
        );

        if (!users.length) {
            return res.status(404).json({
                success: false,
                message: "Account not found."
            });
        }

        const passwordValid = await bcrypt.compare(
            currentPassword,
            users[0].password
        );

        if (!passwordValid) {
            return res.status(400).json({
                success: false,
                message: "Current password is incorrect."
            });
        }

        const hashedPassword = await bcrypt.hash(
            newPassword,
            12
        );

        await db.execute(
            `UPDATE users
             SET password = ?,
                 token_version = token_version + 1
             WHERE user_id = ?`,
            [hashedPassword, id]
        );

        return res.json({
            success: true,
            message: "Password updated successfully. Please log in again."
        });

    } catch (error) {
        next(error);
    }
};


// GET /api/settings/security
exports.getSecurity = async (req, res, next) => {
    try {
        const id = getUserId(req);

        const [users] = await db.execute(
            `SELECT created_at, last_login, status
             FROM users
             WHERE user_id = ?
             LIMIT 1`,
            [id]
        );

        if (!users.length) {
            return res.status(404).json({
                success: false,
                message: "Account not found."
            });
        }

        return res.json({
            success: true,
            security: users[0]
        });

    } catch (error) {
        next(error);
    }
};


// POST /api/settings/logout-all
exports.logoutAll = async (req, res, next) => {
    try {
        const id = getUserId(req);

        await db.execute(
            `UPDATE users
             SET token_version = token_version + 1
             WHERE user_id = ?`,
            [id]
        );

        return res.json({
            success: true,
            message: "All existing sessions have been revoked. Please log in again."
        });

    } catch (error) {
        next(error);
    }
};


// GET /api/settings/export
exports.exportData = async (req, res, next) => {
    try {
        const id = getUserId(req);

        const [users] = await db.execute(
            `SELECT user_id, full_name, email, created_at, last_login
             FROM users
             WHERE user_id = ?
             LIMIT 1`,
            [id]
        );

        if (!users.length) {
            return res.status(404).json({
                success: false,
                message: "Account not found."
            });
        }

        // Export existing interview session information.
        const [interviews] = await db.execute(
            `SELECT
                session_id,
                job_role_id,
                custom_role,
                interview_round,
                difficulty,
                total_questions,
                status,
                created_at,
                updated_at
             FROM interview_sessions
             WHERE user_id = ?
             ORDER BY created_at DESC`,
            [id]
        );

        const data = {
            exportedAt: new Date().toISOString(),

            account: users[0],

            interviewHistory: interviews
        };

        return res.json({
            success: true,
            data
        });

    } catch (error) {
        next(error);
    }
};


// DELETE /api/settings/account
exports.deleteAccount = async (req, res, next) => {
    let connection;

    try {
        const id = getUserId(req);

        const password = String(
            req.body.password || ""
        );

        if (!password) {
            return res.status(400).json({
                success: false,
                message: "Password confirmation is required."
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();

        const [users] = await connection.execute(
            `SELECT password
             FROM users
             WHERE user_id = ?
             FOR UPDATE`,
            [id]
        );

        if (!users.length) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Account not found."
            });
        }

        const passwordValid = await bcrypt.compare(
            password,
            users[0].password
        );

        if (!passwordValid) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Password is incorrect."
            });
        }

        // Delete only after checking the actual database
        // foreign-key relationships and cascade behaviour.
        await connection.execute(
            `DELETE FROM users WHERE user_id = ?`,
            [id]
        );

        await connection.commit();

        return res.json({
            success: true,
            message: "Account deleted successfully."
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error("Delete Account Error:", error);

        if (error.code === "ER_ROW_IS_REFERENCED_2") {
            return res.status(409).json({
                success: false,
                message: "Your account has related records. Database relationships must be configured before deletion."
            });
        }

        next(error);

    } finally {

        if (connection) {
            connection.release();
        }
    }
};
