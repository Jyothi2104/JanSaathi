const express = require("express");
const crypto = require("crypto");
const { ObjectId } = require("mongodb");
const { getDB } = require("../database");
const { analyzeComplaint, VALID_CATEGORIES, VALID_URGENCY } = require("../gemini");
const { validateComplaintText } = require("../utils/validators");
const { verifyToken, verifyOfficerToken, verifyCitizenToken } = require("../middleware/auth");
const { createRateLimiter } = require("../middleware/security");

const router = express.Router();
const complaints = () => getDB().collection("complaints");

const ALLOWED_STATUSES = ["New", "In Progress", "Resolved"];
const ALLOWED_LANGUAGES = [
    "English",
    "Hindi",
    "Telugu",
    "Tamil",
    "Kannada",
    "Marathi",
    "Bengali",
    "Gujarati",
    "Malayalam"
];
const DEPARTMENT_CATEGORY_MAP = {
    "Water Supply": "water",
    "Electricity": "electricity",
    "Roads & Infrastructure": "roads",
    "Sanitation": "sanitation",
    "Public Health": "health"
};

function getOfficerCategoryScope(user) {
    const dept = String(user?.department || "").trim();
    return DEPARTMENT_CATEGORY_MAP[dept] || null;
}

const submitLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 15,
    keyPrefix: "complaint-submit",
    message: "Too many complaints submitted recently. Please wait a few minutes and try again."
});

const trackLimiter = createRateLimiter({
    windowMs: 5 * 60 * 1000,
    max: 40,
    keyPrefix: "complaint-track",
    message: "Too many tracking requests. Please slow down and try again."
});

// Submit complaint (requires verified logged-in citizen)
router.post("/", submitLimiter, verifyCitizenToken, async (req, res) => {
    try {
        const rawText = req.body?.complaintText;
        const rawLanguage = req.body?.language;
        const rawCategory = req.body?.category;

        if (typeof rawText !== "string" || typeof rawLanguage !== "string") {
            return res.status(400).json({ message: "Complaint text and language are required." });
        }

        const complaintCheck = validateComplaintText(rawText);
        if (!complaintCheck.valid) {
            return res.status(400).json({ message: complaintCheck.message });
        }
        const complaintText = complaintCheck.value;

        const language = ALLOWED_LANGUAGES.find(
            (lang) => lang.toLowerCase() === rawLanguage.trim().toLowerCase()
        ) || "English";

        const requestedCategory = typeof rawCategory === "string"
            ? rawCategory.trim().toLowerCase()
            : "";
        const categoryHint = VALID_CATEGORIES.includes(requestedCategory) ? requestedCategory : "";

        const ai = await analyzeComplaint(complaintText, language, categoryHint);
        if (ai.isValidComplaint === false) {
            return res.status(400).json({
                message: ai.rejectionReason ||
                    "Please describe a real civic issue (for example: no water supply, power cut, broken road, or garbage collection)."
            });
        }
        const now = new Date();

        const complaint = {
            trackingCode: `JS-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
            complaintText,
            language,
            selectedCategory: categoryHint || null,
            category: ai.category,
            urgency: ai.urgency,
            department: ai.department,
            reply: ai.reply,
            aiFallback: Boolean(ai.aiFallback),
            status: "New",
            statusHistory: [
                {
                    status: "New",
                    note: "Grievance registered and routed for department review.",
                    updatedBy: "System",
                    updatedAt: now
                }
            ],
            citizenId: req.user.sub,
            citizenName: req.user.name || "Citizen",
            createdAt: now,
            updatedAt: now
        };

        const result = await complaints().insertOne(complaint);
        res.status(201).json({
            complaint: { ...complaint, id: result.insertedId }
        });
    } catch (error) {
        console.error("Submission error:", error);
        res.status(500).json({ message: "Failed to submit complaint." });
    }
});

// Logged-in citizen's own complaints
router.get("/my", verifyCitizenToken, async (req, res) => {
    try {
        const items = await complaints()
            .find(
                { citizenId: req.user.sub },
                { projection: { _id: 0 } }
            )
            .sort({ createdAt: -1 })
            .limit(100)
            .toArray();

        res.json(items);
    } catch (error) {
        console.error("Fetch citizen complaints error:", error);
        res.status(500).json({ message: "Failed to load your complaints." });
    }
});

// Officers only: aggregate stats (optionally scoped to officer's department via ?scope=mine)
router.get("/stats", verifyOfficerToken, async (req, res) => {
    try {
        const scope = String(req.query.scope || "all").toLowerCase();
        const deptCategory = scope === "mine" ? getOfficerCategoryScope(req.user) : null;
        const matchStage = deptCategory ? [{ $match: { category: deptCategory } }] : [];

        const [statusAgg, categoryAgg] = await Promise.all([
            complaints().aggregate([
                ...matchStage,
                { $group: { _id: "$status", count: { $sum: 1 } } }
            ]).toArray(),
            complaints().aggregate([
                ...matchStage,
                { $group: { _id: { $ifNull: ["$category", "other"] }, count: { $sum: 1 } } }
            ]).toArray()
        ]);

        const statusCounts = { New: 0, "In Progress": 0, Resolved: 0 };
        let total = 0;
        for (const item of statusAgg) {
            if (item._id in statusCounts) {
                statusCounts[item._id] = item.count;
            }
            total += item.count;
        }

        const categories = categoryAgg.map((item) => ({
            name: item._id.charAt(0).toUpperCase() + item._id.slice(1),
            value: item.count
        }));

        res.json({
            total,
            newCount: statusCounts.New,
            inProgressCount: statusCounts["In Progress"],
            resolvedCount: statusCounts.Resolved,
            categories,
            scopedCategory: deptCategory
        });
    } catch (error) {
        console.error("Stats error:", error);
        res.status(500).json({ message: "Failed to load complaint statistics." });
    }
});

// Officers only: filtered directory with server-side pagination and optional department scoping
router.get("/", verifyOfficerToken, async (req, res) => {
    try {
        const { status, category, urgency, search, limit, page, scope } = req.query;
        const filter = {};

        const deptCategory = String(scope || "all").toLowerCase() === "mine"
            ? getOfficerCategoryScope(req.user)
            : null;

        if (status && status !== "All" && ALLOWED_STATUSES.includes(String(status))) {
            filter.status = String(status);
        }
        if (deptCategory) {
            filter.category = deptCategory;
        } else if (category && category !== "All") {
            const cat = String(category).trim().toLowerCase();
            if (VALID_CATEGORIES.includes(cat)) {
                filter.category = cat;
            }
        }
        if (urgency && urgency !== "All") {
            const urg = String(urgency).trim().toLowerCase();
            if (VALID_URGENCY.includes(urg)) {
                filter.urgency = urg;
            }
        }

        if (search && String(search).trim()) {
            const safe = String(search).trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = new RegExp(safe, "i");
            filter.$or = ["complaintText", "trackingCode", "department", "category", "citizenName"]
                .map((field) => ({ [field]: regex }));
        }

        const pageSize = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 200);
        const currentPage = Math.max(parseInt(page, 10) || 1, 1);
        const skip = (currentPage - 1) * pageSize;

        const [totalMatching, list] = await Promise.all([
            complaints().countDocuments(filter),
            complaints()
                .find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(pageSize)
                .toArray()
        ]);

        const totalPages = Math.max(1, Math.ceil(totalMatching / pageSize));
        res.setHeader("X-Total-Count", String(totalMatching));
        res.setHeader("X-Total-Pages", String(totalPages));
        res.setHeader("X-Page", String(currentPage));

        res.json(list);
    } catch (error) {
        console.error("Fetch error:", error);
        res.status(500).json({ message: "Failed to fetch complaints." });
    }
});

// Tracking lookup by tracking code (authenticated citizens or officers)
router.get("/track/:code", trackLimiter, verifyToken, async (req, res) => {
    try {
        const code = String(req.params.code || "").trim().toUpperCase();
        if (!/^JS-[A-F0-9]{8}$/.test(code)) {
            return res.status(400).json({
                message: "Invalid tracking code format. Expected JS-XXXXXXXX."
            });
        }

        const complaint = await complaints().findOne(
            { trackingCode: code },
            { projection: { _id: 0, citizenId: 0 } }
        );
        if (!complaint) {
            return res.status(404).json({ message: "Complaint not found." });
        }
        res.json(complaint);
    } catch (error) {
        console.error("Tracking error:", error);
        res.status(500).json({ message: "Failed to track complaint." });
    }
});

// Officers only: update complaint status with optional resolution remark & timeline entry
router.patch("/:id/status", verifyOfficerToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { status, note } = req.body || {};

        if (!ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({ message: "Invalid status value." });
        }

        const cleanNote = typeof note === "string" ? note.trim().slice(0, 400) : "";
        const updatedBy = req.user.name || req.user.employeeId || req.user.username || req.user.email || req.user.sub;
        const now = new Date();

        const query = ObjectId.isValid(id) && /^[a-f0-9]{24}$/i.test(id)
            ? { $or: [{ _id: new ObjectId(id) }, { trackingCode: id.toUpperCase() }] }
            : { trackingCode: String(id).trim().toUpperCase() };

        const historyEntry = {
            status,
            note: cleanNote || (status === "Resolved"
                ? "Marked as resolved by officer."
                : status === "In Progress"
                    ? "Action started by municipal officer."
                    : "Status updated."),
            updatedBy,
            updatedAt: now
        };

        const result = await complaints().updateOne(
            query,
            {
                $set: {
                    status,
                    updatedAt: now,
                    updatedBy,
                    ...(cleanNote ? { officerNote: cleanNote } : {})
                },
                $push: {
                    statusHistory: historyEntry
                }
            }
        );

        if (!result.matchedCount) {
            return res.status(404).json({ message: "Complaint not found." });
        }
        res.json({ status, historyEntry });
    } catch (error) {
        console.error("Update error:", error);
        res.status(500).json({ message: "Failed to update status." });
    }
});

module.exports = router;
module.exports.getOfficerCategoryScope = getOfficerCategoryScope;
module.exports.DEPARTMENT_CATEGORY_MAP = DEPARTMENT_CATEGORY_MAP;
