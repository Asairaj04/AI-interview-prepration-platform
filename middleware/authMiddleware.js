
const jwt = require("jsonwebtoken");
const db = require("../config/db");

const authMiddleware = async (req, res, next) => {
    try {
        // 1. Check authorization header
        const authorization = req.headers.authorization;

        if (!authorization || !authorization.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is required"
            });
        }

        // 2. Extract token
        const token = authorization.slice(7);

        // 3. Check JWT secret
        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is missing");
        }

        // 4. Verify token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        if (!decoded.userId) {
            return res.status(401).json({
                success: false,
                message: "Invalid authentication token"
            });
        }

        // 5. Retrieve user from database
        const [users] = await db.execute(
            `SELECT
                user_id,
                full_name,
                email,
                role,
                status,
                token_version
             FROM users
             WHERE user_id = ?
             LIMIT 1`,
            [decoded.userId]
        );

        // 6. Check user existence and account status
        if (users.length === 0 || users[0].status !== "active") {
            return res.status(401).json({
                success: false,
                message: "User account not found or inactive"
            });
        }

        const user = users[0];

        // 7. Check token version
        if (
            Number(decoded.tokenVersion || 0) !==
            Number(user.token_version || 0)
        ) {
            return res.status(401).json({
                success: false,
                message: "Session has been revoked. Please sign in again."
            });
        }

        // 8. Attach authenticated user to request
        req.user = {
            userId: user.user_id,
            fullName: user.full_name,
            email: user.email,
            role: user.role
        };

        // 9. Continue to route
        return next();

    } catch (error) {

        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError"
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired token"
            });
        }

        console.error("Authentication error:", error);

        return res.status(500).json({
            success: false,
            message: "Authentication failed"
        });
    }
};

module.exports = authMiddleware;
