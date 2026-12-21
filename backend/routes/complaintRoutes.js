const express = require("express");
const crypto = require("crypto");
const { ObjectId } = require("mongodb");
const { getDB } = require("../database");
const { analyzeComplaint } = require("../gemini");
const { verifyOfficerToken } = require("./authRoutes");

const router = express.Router();
const complaints = () => getDB().collection("complaints");

router.post("/", async (req, res) => {
    try {
        const { complaintText, language, category } = req.body;
        if (!complaintText || !language) {
            return res.status(400).json({ message: "Complaint text and language are required" });
        }

        const ai = await analyzeComplaint(complaintText, language, category);
        const complaint = {
            trackingCode: `JS-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
            complaintText,
            language,
            ...ai,
            status: "New",
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await complaints().insertOne(complaint);
        res.status(201).json({ complaint: { ...complaint, id: result.insertedId } });
    } catch (error) {
        console.error("Submission error:", error);
        res.status(500).json({ message: "Failed to submit complaint" });
    }
});

// Officers only
router.get("/", verifyOfficerToken, async (req, res) => {
    try {
        const { status, category, urgency, search } = req.query;
        const filter = {};
        if (status && status !== "All") filter.status = String(status);
        if (category && category !== "All") filter.category = String(category).toLowerCase();
        if (urgency && urgency !== "All") filter.urgency = String(urgency).toLowerCase();

        if (search && String(search).trim()) {
            const safe = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = new RegExp(safe, "i");
            filter.$or = ["complaintText", "trackingCode", "department", "category"]
                .map((field) => ({ [field]: regex }));
        }

        res.json(await complaints().find(filter).sort({ createdAt: -1 }).toArray());
    } catch (error) {
        console.error("Fetch error:", error);
        res.status(500).json({ message: "Failed to fetch complaints" });
    }
});

// Public, but only by tracking code
router.get("/track/:code", async (req, res) => {
    try {
        const complaint = await complaints().findOne(
            { trackingCode: req.params.code.trim().toUpperCase() },
            { projection: { _id: 0 } }
        );
        if (!complaint) return res.status(404).json({ message: "Complaint not found" });
        res.json(complaint);
    } catch (error) {
        console.error("Tracking error:", error);
        res.status(500).json({ message: "Failed to track complaint" });
    }
});

// Officers only
router.patch("/:id/status", verifyOfficerToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        if (!["New", "In Progress", "Resolved"].includes(status)) {
            return res.status(400).json({ message: "Invalid status" });
        }

        const query = ObjectId.isValid(id)
            ? { $or: [{ _id: new ObjectId(id) }, { trackingCode: id }] }
            : { trackingCode: id };
        const result = await complaints().updateOne(query, { $set: { status, updatedAt: new Date() } });

        if (!result.matchedCount) return res.status(404).json({ message: "Complaint not found" });
        res.json({ status });
    } catch (error) {
        console.error("Update error:", error);
        res.status(500).json({ message: "Failed to update status" });
    }
});

module.exports = router;