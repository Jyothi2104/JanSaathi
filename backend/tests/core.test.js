const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
    normalizeCategory,
    normalizeUrgency,
    buildFallbackResponse
} = require("../gemini");
const {
    signAuthToken,
    verifyToken,
    requireRole
} = require("../middleware/auth");
const { createRateLimiter, securityHeaders } = require("../middleware/security");
const {
    normalizeEmail,
    validateEmailQuality,
    validateComplaintText,
    normalizePhone,
    normalizeEmployeeId,
    detectIdentifier,
    validatePasswordStrength,
    validateName
} = require("../utils/validators");
const { getOfficerCategoryScope } = require("../routes/complaintRoutes");

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-key-at-least-32-characters-long";

function mockRes() {
    const headers = {};
    return {
        statusCode: 200,
        body: null,
        headers,
        setHeader(k, v) { headers[k] = v; },
        status(code) { this.statusCode = code; return this; },
        json(payload) { this.body = payload; return this; }
    };
}

describe("Gemini normalization & fallback helpers", () => {
    it("normalizes valid categories and falls back cleanly", () => {
        assert.equal(normalizeCategory("WATER", ""), "water");
        assert.equal(normalizeCategory("Roads", ""), "roads");
        assert.equal(normalizeCategory("unknown", "health"), "health");
        assert.equal(normalizeCategory("unknown", "also-unknown"), "other");
    });

    it("normalizes urgency to lowercase enum", () => {
        assert.equal(normalizeUrgency("High"), "high");
        assert.equal(normalizeUrgency("LOW"), "low");
        assert.equal(normalizeUrgency("urgent"), "medium");
        assert.equal(normalizeUrgency(null), "medium");
    });

    it("builds localized fallback response honoring selected category", () => {
        const res = buildFallbackResponse("Hindi", "Water");
        assert.equal(res.category, "water");
        assert.equal(res.urgency, "medium");
        assert.equal(res.aiFallback, true);
        assert.match(res.reply, /शिकायत/);
    });
});

describe("Auth middleware & role separation", () => {
    it("rejects missing bearer token with 401", () => {
        const req = { headers: {} };
        const res = mockRes();
        let called = false;
        verifyToken(req, res, () => { called = true; });
        assert.equal(called, false);
        assert.equal(res.statusCode, 401);
    });

    it("blocks citizens from officer-only routes with 403", () => {
        const token = signAuthToken({ sub: "user-1", role: "citizen", name: "Test" }, "1h");
        const req = { headers: { authorization: `Bearer ${token}` } };
        const res = mockRes();
        let nextCalled = false;

        verifyToken(req, res, () => { nextCalled = true; });
        assert.equal(nextCalled, true);

        const officerGuard = requireRole("officer");
        const resForbidden = mockRes();
        let allowed = false;
        officerGuard(req, resForbidden, () => { allowed = true; });
        assert.equal(allowed, false);
        assert.equal(resForbidden.statusCode, 403);
    });

    it("blocks officers from citizen-only routes with 403", () => {
        const token = signAuthToken({ sub: "off-1", role: "officer", name: "Officer" }, "1h");
        const req = { headers: { authorization: `Bearer ${token}` } };
        const res = mockRes();
        verifyToken(req, res, () => {});

        const citizenGuard = requireRole("citizen");
        const resForbidden = mockRes();
        let allowed = false;
        citizenGuard(req, resForbidden, () => { allowed = true; });
        assert.equal(allowed, false);
        assert.equal(resForbidden.statusCode, 403);
    });
});

describe("Security middleware", () => {
    it("sets security headers", () => {
        const res = mockRes();
        let called = false;
        securityHeaders({}, res, () => { called = true; });
        assert.equal(called, true);
        assert.equal(res.headers["X-Content-Type-Options"], "nosniff");
        assert.equal(res.headers["X-Frame-Options"], "DENY");
    });

    it("rate limits after max requests", () => {
        const limiter = createRateLimiter({ windowMs: 60000, max: 2, keyPrefix: "test" });
        const req = { ip: "127.0.0.1" };

        for (let i = 0; i < 2; i++) {
            let called = false;
            limiter(req, mockRes(), () => { called = true; });
            assert.equal(called, true);
        }

        const blockedRes = mockRes();
        let called = false;
        limiter(req, blockedRes, () => { called = true; });
        assert.equal(called, false);
        assert.equal(blockedRes.statusCode, 429);
    });
});

describe("Validators", () => {
    it("normalizes email, phone, and employee IDs", () => {
        assert.equal(normalizeEmail("  User@Example.COM "), "user@example.com");
        assert.equal(normalizeEmail("bad-email"), "");
        assert.equal(normalizePhone("9876543210"), "+919876543210");
        assert.equal(normalizePhone("+91 98765-43210"), "+919876543210");
        assert.equal(normalizePhone("12345"), "");
        assert.equal(normalizeEmployeeId("off-1042"), "OFF-1042");
        assert.equal(normalizeEmployeeId("a"), "");
    });

    it("detects email vs mobile login identifiers", () => {
        assert.deepEqual(detectIdentifier("a@b.com"), { channel: "email", value: "a@b.com" });
        assert.deepEqual(detectIdentifier("9876543210"), { channel: "phone", value: "+919876543210" });
        assert.equal(detectIdentifier("invalid"), null);
    });

    it("validates name and password strength", () => {
        assert.equal(validateName("A").valid, false);
        assert.equal(validateName("Jyothi Mandava").valid, true);
        assert.ok(validatePasswordStrength("short"));
        assert.ok(validatePasswordStrength("onlyletters"));
        assert.equal(validatePasswordStrength("StrongPass1"), null);
    });

    it("rejects gibberish/fake emails while allowing real Indian names", () => {
        assert.equal(validateEmailQuality("jdfbjvn@gmail.com").valid, false);
        assert.equal(validateEmailQuality("asdfgh@gmail.com").valid, false);
        assert.equal(validateEmailQuality("user@gmaill.com").valid, false);
        assert.equal(validateEmailQuality("user@example.com").valid, false);
        assert.equal(validateEmailQuality("aaaaa@gmail.com").valid, false);
        assert.equal(validateEmailQuality("mandavajyothi47@gmail.com").valid, true);
        assert.equal(validateEmailQuality("lakshmi@gmail.com").valid, true);
        assert.equal(validateEmailQuality("siddharth.rao@gmail.com").valid, true);
        assert.equal(validateEmailQuality("krishna@civic.gov.in").valid, true);
    });

    it("rejects gibberish complaints while allowing real English and Indic complaints", () => {
        assert.equal(validateComplaintText("hjkkkkkkijuh").valid, false);
        assert.equal(validateComplaintText("asdfghjkl qwertyui").valid, false);
        assert.equal(validateComplaintText("123456789012").valid, false);
        assert.equal(validateComplaintText("water water water").valid, false);
        assert.equal(validateComplaintText("There has been no water supply in our street for 3 days").valid, true);
        assert.equal(validateComplaintText("हमारे मोहल्ले में पानी नहीं आ रहा है").valid, true);
        assert.equal(validateComplaintText("మా వీధిలో వీధి దీపాలు పని చేయడం లేదు").valid, true);
    });

    it("maps officer departments to complaint category scope accurately", () => {
        assert.equal(getOfficerCategoryScope({ department: "Water Supply" }), "water");
        assert.equal(getOfficerCategoryScope({ department: "Electricity" }), "electricity");
        assert.equal(getOfficerCategoryScope({ department: "Roads & Infrastructure" }), "roads");
        assert.equal(getOfficerCategoryScope({ department: "Sanitation" }), "sanitation");
        assert.equal(getOfficerCategoryScope({ department: "Public Health" }), "health");
        assert.equal(getOfficerCategoryScope({ department: "General Civic Desk" }), null);
    });
});
