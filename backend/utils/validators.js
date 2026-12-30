const dns = require("dns").promises;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const ALLOWED_DEPARTMENTS = [
    "Water Supply",
    "Electricity",
    "Roads & Infrastructure",
    "Sanitation",
    "Public Health",
    "General Civic Desk"
];

const DISPOSABLE_OR_FAKE_DOMAINS = new Set([
    "example.com",
    "example.org",
    "example.net",
    "test.com",
    "invalid",
    "localhost",
    "fake.com",
    "mailinator.com",
    "tempmail.com",
    "10minutemail.com",
    "guerrillamail.com",
    "yopmail.com",
    "trashmail.com"
]);

const DOMAIN_TYPO_SUGGESTIONS = {
    "gamil.com": "gmail.com",
    "gmial.com": "gmail.com",
    "gmaill.com": "gmail.com",
    "gmal.com": "gmail.com",
    "gmail.co": "gmail.com",
    "gmail.cm": "gmail.com",
    "gmail.con": "gmail.com",
    "yaho.com": "yahoo.com",
    "yahooo.com": "yahoo.com",
    "yahoo.co": "yahoo.com",
    "outlok.com": "outlook.com",
    "outllok.com": "outlook.com",
    "hotmal.com": "hotmail.com",
    "hotmial.com": "hotmail.com"
};

const FAKE_LOCAL_PARTS = new Set([
    "test",
    "testing",
    "fake",
    "dummy",
    "asdf",
    "asdfg",
    "asdfgh",
    "qwerty",
    "zxcv",
    "zxcvb",
    "hjkl",
    "abcd",
    "abcde",
    "abcdef",
    "xyz",
    "temp",
    "none",
    "null",
    "sample"
]);

const KEYBOARD_MASH_RE = /(qwerty|asdfg|zxcvb|hjkl|jklm|sdfgh|dfghj|fghjk|ghjkl|poiuy|lkjhg|mnbvc)/i;

function maxConsecutiveConsonants(str) {
    const matches = str.toLowerCase().match(/[bcdfghjklmnpqrstvwxyz]+/g);
    if (!matches) return 0;
    return Math.max(...matches.map((m) => m.length));
}

function getLatinVowelRatio(str) {
    const letters = str.toLowerCase().replace(/[^a-z]/g, "");
    if (letters.length === 0) return 1;
    const vowels = (letters.match(/[aeiou]/g) || []).length;
    return vowels / letters.length;
}

function looksLikeLatinGibberishToken(token) {
    const clean = token.toLowerCase().replace(/[^a-z]/g, "");
    if (clean.length < 5) return false;
    if (/(.)\1{3,}/.test(clean)) return true; // kkkk, aaaa
    if (KEYBOARD_MASH_RE.test(clean)) return true;
    const vowels = (clean.match(/[aeiou]/g) || []).length;
    const maxCons = maxConsecutiveConsonants(clean);
    if (vowels === 0 && clean.length >= 5) return true; // jdfbjvn
    if (maxCons >= 6) return true;
    if (clean.length >= 6 && vowels / clean.length < 0.15) return true;
    return false;
}

function normalizeEmail(input) {
    if (typeof input !== "string") return "";
    const email = input.trim().toLowerCase();
    if (!EMAIL_REGEX.test(email) || email.length > 120) return "";
    return email;
}

function validateEmailQuality(email) {
    const normalized = normalizeEmail(email);
    if (!normalized) {
        return { valid: false, message: "Please enter a valid email address." };
    }

    const [localPart = "", domain = ""] = normalized.split("@");
    const alphaOnly = localPart.replace(/[^a-z]/g, "");

    if (DOMAIN_TYPO_SUGGESTIONS[domain]) {
        return {
            valid: false,
            message: `Invalid email domain "${domain}". Did you mean "${DOMAIN_TYPO_SUGGESTIONS[domain]}"?`
        };
    }

    if (DISPOSABLE_OR_FAKE_DOMAINS.has(domain)) {
        return {
            valid: false,
            message: "Please use a real, active personal or work email address (temporary or example domains are not allowed)."
        };
    }

    if (localPart.length < 3 || FAKE_LOCAL_PARTS.has(localPart)) {
        return {
            valid: false,
            message: "Please enter a real, valid email address (test or placeholder addresses are not allowed)."
        };
    }

    // Check repeated characters (e.g., aaaaa@gmail.com, 11111@gmail.com)
    if (/(.)\1{4,}/.test(localPart)) {
        return {
            valid: false,
            message: "That email address appears invalid. Please enter your real email address."
        };
    }

    // Check dot/underscore-separated segments for keyboard mash or no-vowel gibberish (e.g., jdfbjvn@gmail.com)
    const segments = localPart.split(/[._\-+0-9]+/).filter(Boolean);
    if (segments.some((seg) => looksLikeLatinGibberishToken(seg))) {
        return {
            valid: false,
            message: "That email address looks random or invalid. Please enter a real email address."
        };
    }

    if (alphaOnly.length >= 6 && getLatinVowelRatio(alphaOnly) < 0.15) {
        return {
            valid: false,
            message: "That email address looks invalid. Please enter a real email address."
        };
    }

    return { valid: true, value: normalized };
}

async function validateEmailDomain(email) {
    const [, rawDomain = ""] = String(email || "").split("@");
    const domain = rawDomain.trim().toLowerCase();

    if (!domain) {
        return { valid: false, message: "Invalid email address." };
    }

    try {
        const mxRecords = await dns.resolveMx(domain);
        if (!Array.isArray(mxRecords) || mxRecords.length === 0) {
            return {
                valid: false,
                message: `The email domain "${domain}" cannot receive emails. Please check your email address.`
            };
        }
        return { valid: true };
    } catch (err) {
        if (err && (err.code === "ENOTFOUND" || err.code === "ENODATA" || err.code === "ENAMETOOLONG")) {
            return {
                valid: false,
                message: `The email domain "${domain}" does not exist or cannot receive emails. Please check your email address.`
            };
        }
        // Transient DNS timeout/SERVFAIL — don't falsely block real users
        console.warn(`MX lookup skipped for ${domain}:`, err?.code || err?.message);
        return { valid: true };
    }
}

function validateComplaintText(input) {
    if (typeof input !== "string") {
        return { valid: false, message: "Please describe your civic issue." };
    }

    const text = input.trim();
    if (text.length < 10) {
        return { valid: false, message: "Please describe your issue in at least 10 characters." };
    }
    if (text.length > 2000) {
        return { valid: false, message: "Complaint text must be 2000 characters or fewer." };
    }

    // Reject repeated character spam in ANY script (e.g., kkkkkk, कककककक, !!!!!!)
    if (/(.)\1{4,}/u.test(text)) {
        return {
            valid: false,
            message: "Please enter a clear, meaningful description of a real civic issue (avoid repeated characters)."
        };
    }

    // Reject strings with too few distinct characters
    const compact = text.replace(/\s+/g, "").toLowerCase();
    const uniqueChars = new Set([...compact]).size;
    if (compact.length >= 10 && uniqueChars <= 3) {
        return {
            valid: false,
            message: "Please describe a real civic issue in a complete sentence."
        };
    }

    // Reject numbers/punctuation-only text (allow any Unicode letter script)
    const lettersOnly = text.replace(/[^\p{L}]/gu, "");
    if (lettersOnly.length < 6) {
        return {
            valid: false,
            message: "Please describe your civic issue using words (not just numbers or symbols)."
        };
    }

    // Apply Latin-specific checks ONLY when text is predominantly Latin script (protects Hindi/Telugu/etc.)
    const latinCount = (text.match(/[A-Za-z]/g) || []).length;
    const isMostlyLatin = latinCount / lettersOnly.length > 0.7;

    if (isMostlyLatin) {
        const words = text.split(/\s+/).filter((w) => /[A-Za-z]/.test(w));

        if (words.length < 2) {
            return {
                valid: false,
                message: "Please write a short sentence describing your civic issue (at least 2–3 words)."
            };
        }

        // Reject if most words are identical (e.g., "water water water")
        const uniqueWords = new Set(words.map((w) => w.toLowerCase().replace(/[^a-z]/g, ""))).size;
        if (uniqueWords < 2) {
            return {
                valid: false,
                message: "Please describe your civic issue clearly instead of repeating the same word."
            };
        }

        // Reject keyboard mash or gibberish tokens
        const gibberishWords = words.filter((w) => looksLikeLatinGibberishToken(w));
        if (gibberishWords.length > 0 && gibberishWords.length / words.length >= 0.4) {
            return {
                valid: false,
                message: "That looks like random text rather than a civic complaint. Please describe the real issue clearly."
            };
        }

        // Reject overall vowel-starved text
        if (getLatinVowelRatio(text) < 0.18) {
            return {
                valid: false,
                message: "Please enter a readable description of a real civic issue."
            };
        }
    }

    return { valid: true, value: text };
}

function normalizePhone(input) {
    if (typeof input !== "string") return "";
    const stripped = input.trim().replace(/[\s\-()]/g, "");
    if (/^[6-9]\d{9}$/.test(stripped)) {
        return `+91${stripped}`;
    }
    if (/^91[6-9]\d{9}$/.test(stripped)) {
        return `+${stripped}`;
    }
    if (/^\+[1-9]\d{7,14}$/.test(stripped)) {
        return stripped;
    }
    return "";
}

function normalizeEmployeeId(input) {
    if (typeof input !== "string") return "";
    const cleaned = input.trim().toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z0-9][A-Z0-9\-_]{2,29}$/.test(cleaned)) return "";
    return cleaned;
}

function detectIdentifier(raw) {
    if (typeof raw !== "string") return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;

    if (trimmed.includes("@")) {
        const email = normalizeEmail(trimmed);
        return email ? { channel: "email", value: email } : null;
    }

    const phone = normalizePhone(trimmed);
    return phone ? { channel: "phone", value: phone } : null;
}

function validatePasswordStrength(password) {
    if (typeof password !== "string" || password.length < 8) {
        return "Password must be at least 8 characters long.";
    }
    if (password.length > 128) {
        return "Password must be 128 characters or fewer.";
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        return "Password must include at least one letter and one number.";
    }
    return null;
}

function validateName(input, label = "Full name") {
    const name = typeof input === "string" ? input.trim() : "";
    if (!name || name.length < 2 || name.length > 80) {
        return { valid: false, message: `${label} must be between 2 and 80 characters.` };
    }
    return { valid: true, value: name };
}

module.exports = {
    ALLOWED_DEPARTMENTS,
    normalizeEmail,
    validateEmailQuality,
    validateEmailDomain,
    validateComplaintText,
    normalizePhone,
    normalizeEmployeeId,
    detectIdentifier,
    validatePasswordStrength,
    validateName
};
