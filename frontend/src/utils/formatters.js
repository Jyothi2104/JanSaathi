export function normalizeUrgencyKey(urgency) {
    const val = String(urgency || "").trim().toLowerCase();
    if (val === "low") return "low";
    if (val === "high") return "high";
    return "medium";
}

export function getUrgencyLabel(urgency, t) {
    const key = normalizeUrgencyKey(urgency);
    if (key === "low") return t("urgencyLow");
    if (key === "high") return t("urgencyHigh");
    return t("urgencyMedium");
}

export function getStatusLabel(status, t) {
    if (status === "New") return t("statusNew");
    if (status === "In Progress") return t("statusInProgress");
    return t("statusResolved");
}

export function getStatusClass(status) {
    return `status-${String(status || "").toLowerCase().replace(/\s+/g, "-")}`;
}

export function getCategoryLabel(category, t) {
    const key = String(category || "").trim().toLowerCase();
    const map = {
        water: "catWater",
        electricity: "catElectricity",
        roads: "catRoads",
        sanitation: "catSanitation",
        health: "catHealth",
        other: "catOther"
    };
    if (map[key]) return t(map[key]);
    return key ? key.charAt(0).toUpperCase() + key.slice(1) : t("catOther");
}

export function evaluatePasswordStrength(password) {
    if (!password) return { score: 0, label: "", checks: { length: false, letter: false, number: false, special: false } };
    const checks = {
        length: password.length >= 8,
        letter: /[A-Za-z]/.test(password),
        number: /\d/.test(password),
        special: /[^A-Za-z0-9]/.test(password)
    };
    const score = Object.values(checks).filter(Boolean).length;
    const label = score <= 1 ? "Weak" : score === 2 ? "Fair" : score === 3 ? "Good" : "Strong";
    return { score, label, checks };
}
