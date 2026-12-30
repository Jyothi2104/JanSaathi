const jwt = require("jsonwebtoken");

const JWT_ISSUER = "jansaathi-api";
const JWT_AUDIENCE = "jansaathi-client";

function getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error("JWT_SECRET environment variable is required");
    }
    return secret;
}

function signAuthToken(payload, expiresIn = "12h") {
    return jwt.sign(payload, getJwtSecret(), {
        expiresIn,
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE
    });
}

function extractBearerToken(req) {
    const authHeader = req.headers.authorization || "";
    const [scheme, token] = authHeader.split(" ");
    if (scheme !== "Bearer" || !token) {
        return null;
    }
    return token.trim();
}

function verifyTokenString(token) {
    return jwt.verify(token, getJwtSecret(), {
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE
    });
}

function verifyToken(req, res, next) {
    const token = extractBearerToken(req);
    if (!token) {
        return res.status(401).json({ message: "Authentication required. Please sign in." });
    }

    try {
        req.user = verifyTokenString(token);
        next();
    } catch (error) {
        const expired = error && error.name === "TokenExpiredError";
        return res.status(expired ? 401 : 403).json({
            message: expired ? "Your session has expired. Please sign in again." : "Invalid authentication token."
        });
    }
}

function optionalAuth(req, _res, next) {
    const token = extractBearerToken(req);
    if (!token) {
        return next();
    }

    try {
        req.user = verifyTokenString(token);
    } catch {
        req.user = null;
    }
    next();
}

function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: "Authentication required." });
        }
        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ message: "You do not have permission to perform this action." });
        }
        next();
    };
}

const verifyOfficerToken = [verifyToken, requireRole("officer")];
const verifyCitizenToken = [verifyToken, requireRole("citizen")];

module.exports = {
    JWT_ISSUER,
    JWT_AUDIENCE,
    signAuthToken,
    verifyToken,
    optionalAuth,
    requireRole,
    verifyOfficerToken,
    verifyCitizenToken
};
