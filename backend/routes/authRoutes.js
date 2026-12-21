const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

const router = express.Router();
const { OFFICER_USERNAME, OFFICER_PASSWORD_HASH, JWT_SECRET } = process.env;

if (!OFFICER_USERNAME || !OFFICER_PASSWORD_HASH || !JWT_SECRET) {
    throw new Error("Set OFFICER_USERNAME, OFFICER_PASSWORD_HASH and JWT_SECRET in .env");
}

router.post("/login", async (req, res) => {
    const { username, password } = req.body || {};
    const valid = username === OFFICER_USERNAME &&
        typeof password === "string" &&
        await bcrypt.compare(password, OFFICER_PASSWORD_HASH);

    if (!valid) return res.status(401).json({ message: "Invalid username or password" });

    const token = jwt.sign({ username, role: "officer" }, JWT_SECRET, { expiresIn: "12h" });
    res.json({ token, officer: { username, role: "officer" } });
});

function verifyOfficerToken(req, res, next) {
    const [type, token] = (req.headers.authorization || "").split(" ");
    if (type !== "Bearer" || !token) {
        return res.status(401).json({ message: "Authorization token required" });
    }
    try {
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch {
        res.status(403).json({ message: "Invalid or expired token" });
    }
}

router.get("/me", verifyOfficerToken, (req, res) => res.json({ valid: true, user: req.user }));

module.exports = router;
module.exports.verifyOfficerToken = verifyOfficerToken;