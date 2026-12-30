const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { ObjectId } = require("mongodb");
const { getDB } = require("../database");
const {
    signAuthToken,
    verifyToken,
    verifyOfficerToken
} = require("../middleware/auth");
const { createRateLimiter } = require("../middleware/security");
const {
    ALLOWED_DEPARTMENTS,
    normalizeEmail,
    validateEmailQuality,
    validateEmailDomain,
    normalizePhone,
    normalizeEmployeeId,
    detectIdentifier,
    validatePasswordStrength,
    validateName
} = require("../utils/validators");

const router = express.Router();
const users = () => getDB().collection("users");
const officers = () => getDB().collection("officers");

const { OFFICER_USERNAME, OFFICER_PASSWORD_HASH, JWT_SECRET, OFFICER_REGISTRATION_CODE } = process.env;

if (!JWT_SECRET) {
    throw new Error("Set JWT_SECRET in .env");
}

if (JWT_SECRET.length < 32) {
    console.warn("WARNING: JWT_SECRET should be at least 32 characters long for strong security.");
}

// Pre-computed dummy hash so missing accounts take comparable time during bcrypt compare
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(crypto.randomBytes(24).toString("hex"), 12);

const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    keyPrefix: "auth",
    message: "Too many login attempts. Please wait 15 minutes and try again."
});

const registerLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 15,
    keyPrefix: "register",
    message: "Too many registration attempts. Please try again shortly."
});

function safeCitizenPayload(doc) {
    return {
        id: String(doc._id),
        name: doc.name,
        email: doc.email || "",
        phone: doc.phone || "",
        role: "citizen",
        createdAt: doc.createdAt
    };
}

function safeOfficerPayload(doc) {
    return {
        id: String(doc._id),
        name: doc.name,
        email: doc.email || "",
        phone: doc.phone || "",
        employeeId: doc.employeeId || doc.username || "",
        department: doc.department || "General Civic Desk",
        role: "officer",
        createdAt: doc.createdAt
    };
}

function extractIdentifier(body) {
    if (typeof body?.identifier === "string" && body.identifier.trim()) return body.identifier;
    if (typeof body?.email === "string" && body.email.trim()) return body.email;
    if (typeof body?.phone === "string" && body.phone.trim()) return body.phone;
    if (typeof body?.username === "string" && body.username.trim()) return body.username;
    if (typeof body?.employeeId === "string" && body.employeeId.trim()) return body.employeeId;
    return "";
}

function timingSafeEqualString(a, b) {
    if (typeof a !== "string" || typeof b !== "string") return false;
    const bufA = Buffer.from(a, "utf8");
    const bufB = Buffer.from(b, "utf8");
    return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

// ============================================================================
// CITIZEN AUTHENTICATION (MongoDB `users` collection)
// ============================================================================

async function handleCitizenRegister(req, res) {
    try {
        const nameCheck = validateName(req.body?.name, "Full name");
        if (!nameCheck.valid) {
            return res.status(400).json({ message: nameCheck.message });
        }

        const emailQuality = validateEmailQuality(req.body?.email);
        if (!emailQuality.valid) {
            return res.status(400).json({ message: emailQuality.message });
        }
        const email = emailQuality.value;

        const domainCheck = await validateEmailDomain(email);
        if (!domainCheck.valid) {
            return res.status(400).json({ message: domainCheck.message });
        }

        const phone = normalizePhone(req.body?.phone);
        if (!phone) {
            return res.status(400).json({
                message: "Please enter a valid mobile number (e.g., 9876543210 or +919876543210)."
            });
        }

        const password = typeof req.body?.password === "string" ? req.body.password : "";
        const passwordError = validatePasswordStrength(password);
        if (passwordError) {
            return res.status(400).json({ message: passwordError });
        }

        const [existingEmail, existingPhone] = await Promise.all([
            users().findOne({ email }, { projection: { _id: 1 } }),
            users().findOne({ phone }, { projection: { _id: 1 } })
        ]);

        if (existingEmail) {
            return res.status(409).json({
                message: "An account with this email address already exists. Please log in instead."
            });
        }
        if (existingPhone) {
            return res.status(409).json({
                message: "An account with this mobile number already exists. Please log in instead."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);
        const now = new Date();
        const userDoc = {
            name: nameCheck.value,
            email,
            phone,
            passwordHash,
            role: "citizen",
            createdAt: now,
            updatedAt: now,
            lastLoginAt: now
        };

        const result = await users().insertOne(userDoc);
        const user = safeCitizenPayload({ ...userDoc, _id: result.insertedId });

        const token = signAuthToken(
            {
                sub: user.id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: "citizen"
            },
            "24h"
        );

        res.status(201).json({
            message: "Account created successfully!",
            token,
            user
        });
    } catch (error) {
        if (error?.code === 11000) {
            const key = Object.keys(error.keyPattern || {})[0];
            const label = key === "phone" ? "mobile number" : "email address";
            return res.status(409).json({
                message: `An account with this ${label} already exists. Please log in instead.`
            });
        }
        console.error("Citizen registration error:", error);
        res.status(500).json({ message: "Unable to create your account right now. Please try again." });
    }
}

async function handleCitizenLogin(req, res) {
    try {
        const parsed = detectIdentifier(extractIdentifier(req.body));
        const password = typeof req.body?.password === "string" ? req.body.password : "";

        if (!parsed) {
            return res.status(400).json({
                message: "Please enter a valid registered email address or mobile number."
            });
        }
        if (!password) {
            return res.status(400).json({ message: "Please enter your password." });
        }

        const userDoc = await users().findOne({ [parsed.channel]: parsed.value });
        const passwordMatches = await bcrypt.compare(
            password,
            userDoc?.passwordHash || DUMMY_PASSWORD_HASH
        );

        if (!userDoc || !passwordMatches) {
            return res.status(401).json({
                message: "Invalid email/mobile number or password. Please check and try again."
            });
        }

        await users().updateOne({ _id: userDoc._id }, { $set: { lastLoginAt: new Date() } });

        const user = safeCitizenPayload(userDoc);
        const token = signAuthToken(
            {
                sub: user.id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: "citizen"
            },
            "24h"
        );

        res.json({
            message: "Welcome back!",
            token,
            user
        });
    } catch (error) {
        console.error("Citizen login error:", error);
        res.status(500).json({ message: "Unable to sign in right now. Please try again." });
    }
}

router.post("/register", registerLimiter, handleCitizenRegister);
router.post("/citizen/register", registerLimiter, handleCitizenRegister);
router.post("/login/citizen", authLimiter, handleCitizenLogin);
router.post("/citizen/login", authLimiter, handleCitizenLogin);

// ============================================================================
// OFFICER AUTHENTICATION (MongoDB `officers` collection + optional .env fallback)
// ============================================================================

async function handleOfficerRegister(req, res) {
    try {
        if (OFFICER_REGISTRATION_CODE) {
            const providedCode = typeof req.body?.registrationCode === "string"
                ? req.body.registrationCode.trim()
                : "";
            if (!timingSafeEqualString(providedCode, OFFICER_REGISTRATION_CODE)) {
                return res.status(403).json({
                    message: "Invalid officer authorization code."
                });
            }
        }

        const nameCheck = validateName(req.body?.name, "Officer full name");
        if (!nameCheck.valid) {
            return res.status(400).json({ message: nameCheck.message });
        }

        const emailQuality = validateEmailQuality(req.body?.email);
        if (!emailQuality.valid) {
            return res.status(400).json({ message: emailQuality.message });
        }
        const email = emailQuality.value;

        const domainCheck = await validateEmailDomain(email);
        if (!domainCheck.valid) {
            return res.status(400).json({ message: domainCheck.message });
        }

        const phone = normalizePhone(req.body?.phone);
        if (!phone) {
            return res.status(400).json({
                message: "Please enter a valid mobile number (e.g., 9876543210 or +919876543210)."
            });
        }

        const employeeId = normalizeEmployeeId(req.body?.employeeId);
        if (!employeeId) {
            return res.status(400).json({
                message: "Employee / Badge ID must be 3–30 letters, numbers, dashes, or underscores (e.g., OFF-1042)."
            });
        }

        const rawDepartment = typeof req.body?.department === "string" ? req.body.department.trim() : "";
        const department = ALLOWED_DEPARTMENTS.includes(rawDepartment)
            ? rawDepartment
            : "General Civic Desk";

        const password = typeof req.body?.password === "string" ? req.body.password : "";
        const passwordError = validatePasswordStrength(password);
        if (passwordError) {
            return res.status(400).json({ message: passwordError });
        }

        const [existingEmail, existingEmployeeId] = await Promise.all([
            officers().findOne({ email }, { projection: { _id: 1 } }),
            officers().findOne({ employeeId }, { projection: { _id: 1 } })
        ]);

        if (existingEmail) {
            return res.status(409).json({
                message: "An officer account with this email already exists. Please sign in."
            });
        }
        if (existingEmployeeId) {
            return res.status(409).json({
                message: "An officer account with this Employee / Badge ID already exists. Please sign in."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);
        const now = new Date();
        const officerDoc = {
            name: nameCheck.value,
            email,
            phone,
            employeeId,
            department,
            passwordHash,
            role: "officer",
            createdAt: now,
            updatedAt: now,
            lastLoginAt: now
        };

        const result = await officers().insertOne(officerDoc);
        const officer = safeOfficerPayload({ ...officerDoc, _id: result.insertedId });

        const token = signAuthToken(
            {
                sub: officer.id,
                name: officer.name,
                email: officer.email,
                employeeId: officer.employeeId,
                department: officer.department,
                role: "officer"
            },
            "12h"
        );

        res.status(201).json({
            message: "Officer account registered successfully!",
            token,
            user: officer,
            officer
        });
    } catch (error) {
        if (error?.code === 11000) {
            const key = Object.keys(error.keyPattern || {})[0];
            const label = key === "employeeId" ? "Employee / Badge ID" : "email address";
            return res.status(409).json({
                message: `An officer account with this ${label} already exists. Please sign in.`
            });
        }
        console.error("Officer registration error:", error);
        res.status(500).json({ message: "Unable to register officer account right now." });
    }
}

async function handleOfficerLogin(req, res) {
    try {
        const rawId = extractIdentifier(req.body).trim();
        const password = typeof req.body?.password === "string" ? req.body.password : "";

        if (!rawId || !password) {
            return res.status(400).json({
                message: "Please enter your official email / Employee ID and password."
            });
        }

        const normalizedEmail = normalizeEmail(rawId);
        const normalizedEmpId = normalizeEmployeeId(rawId);
        const lookupClauses = [];
        if (normalizedEmail) lookupClauses.push({ email: normalizedEmail });
        if (normalizedEmpId) lookupClauses.push({ employeeId: normalizedEmpId });

        const officerDoc = lookupClauses.length > 0
            ? await officers().findOne({ $or: lookupClauses })
            : null;

        if (officerDoc) {
            const matches = await bcrypt.compare(password, officerDoc.passwordHash);
            if (!matches) {
                return res.status(401).json({
                    message: "Invalid officer credentials. Please check and try again."
                });
            }

            await officers().updateOne({ _id: officerDoc._id }, { $set: { lastLoginAt: new Date() } });
            const officer = safeOfficerPayload(officerDoc);
            const token = signAuthToken(
                {
                    sub: officer.id,
                    name: officer.name,
                    email: officer.email,
                    employeeId: officer.employeeId,
                    department: officer.department,
                    role: "officer"
                },
                "12h"
            );

            return res.json({
                message: "Officer authentication successful.",
                token,
                user: officer,
                officer
            });
        }

        if (OFFICER_USERNAME && OFFICER_PASSWORD_HASH) {
            const usernameMatches = timingSafeEqualString(rawId, OFFICER_USERNAME);
            const passwordMatches = await bcrypt.compare(
                password,
                usernameMatches ? OFFICER_PASSWORD_HASH : DUMMY_PASSWORD_HASH
            );

            if (usernameMatches && passwordMatches) {
                const officer = {
                    sub: `officer:${OFFICER_USERNAME}`,
                    username: OFFICER_USERNAME,
                    employeeId: OFFICER_USERNAME.toUpperCase(),
                    name: "Grievance Officer",
                    department: "General Civic Desk",
                    role: "officer"
                };

                const token = signAuthToken(officer, "12h");
                return res.json({
                    message: "Officer authentication successful.",
                    token,
                    user: officer,
                    officer
                });
            }
        } else {
            await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
        }

        return res.status(401).json({
            message: "Invalid officer credentials. Please check and try again."
        });
    } catch (error) {
        console.error("Officer login error:", error);
        res.status(500).json({ message: "Unable to process officer login right now." });
    }
}

router.post("/officer/register", registerLimiter, handleOfficerRegister);
router.post("/officer/login", authLimiter, handleOfficerLogin);
router.post("/login", authLimiter, handleOfficerLogin);

// ============================================================================
// SESSION VERIFICATION & SHARED ENDPOINTS
// ============================================================================

router.get("/departments", (_req, res) => {
    res.json({
        departments: ALLOWED_DEPARTMENTS,
        officerCodeRequired: Boolean(OFFICER_REGISTRATION_CODE)
    });
});

router.get("/me", verifyToken, async (req, res) => {
    try {
        if (req.user.role === "officer") {
            if (String(req.user.sub || "").startsWith("officer:")) {
                return res.json({
                    valid: true,
                    user: {
                        sub: req.user.sub,
                        username: req.user.username,
                        employeeId: req.user.employeeId || req.user.username,
                        name: req.user.name || "Grievance Officer",
                        department: req.user.department || "General Civic Desk",
                        role: "officer"
                    }
                });
            }

            if (!ObjectId.isValid(req.user.sub)) {
                return res.status(401).json({ message: "Invalid session." });
            }

            const officerDoc = await officers().findOne({ _id: new ObjectId(req.user.sub) });
            if (!officerDoc) {
                return res.status(401).json({ message: "Account no longer exists." });
            }

            return res.json({
                valid: true,
                user: safeOfficerPayload(officerDoc)
            });
        }

        if (!ObjectId.isValid(req.user.sub)) {
            return res.status(401).json({ message: "Invalid session." });
        }

        const userDoc = await users().findOne({ _id: new ObjectId(req.user.sub) });
        if (!userDoc) {
            return res.status(401).json({ message: "Account no longer exists." });
        }

        return res.json({
            valid: true,
            user: safeCitizenPayload(userDoc)
        });
    } catch (error) {
        console.error("Session check error:", error);
        res.status(500).json({ message: "Failed to verify session." });
    }
});

router.post("/password/change", authLimiter, verifyToken, async (req, res) => {
    try {
        const currentPassword = typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
        const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ message: "Current password and new password are required." });
        }

        const passwordError = validatePasswordStrength(newPassword);
        if (passwordError) {
            return res.status(400).json({ message: passwordError });
        }

        if (!ObjectId.isValid(req.user.sub)) {
            return res.status(400).json({ message: "Password for this account is managed in .env." });
        }

        const collection = req.user.role === "officer" ? officers() : users();
        const doc = await collection.findOne({ _id: new ObjectId(req.user.sub) });
        if (!doc) {
            return res.status(404).json({ message: "Account not found." });
        }

        const matches = await bcrypt.compare(currentPassword, doc.passwordHash);
        if (!matches) {
            return res.status(401).json({ message: "Current password is incorrect." });
        }

        const passwordHash = await bcrypt.hash(newPassword, 12);
        await collection.updateOne({ _id: doc._id }, { $set: { passwordHash, updatedAt: new Date() } });

        res.json({ message: "Password changed successfully." });
    } catch (error) {
        console.error("Change password error:", error);
        res.status(500).json({ message: "Failed to change password." });
    }
});

router.post("/logout", (_req, res) => {
    res.json({ message: "Signed out successfully." });
});

module.exports = router;
module.exports.verifyOfficerToken = verifyOfficerToken;
