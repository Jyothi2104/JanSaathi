import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import api from "./api";
import { useAuth } from "./AuthContext";
import { useLanguage } from "./LanguageContext";
import { evaluatePasswordStrength } from "./utils/formatters";

const DEFAULT_DEPARTMENTS = [
    "Water Supply",
    "Electricity",
    "Roads & Infrastructure",
    "Sanitation",
    "Public Health",
    "General Civic Desk"
];

function OfficerAuth() {
    const { t } = useLanguage();
    const { loginOfficer, registerOfficer, isAuthenticated, isOfficer, authLoading } = useAuth();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const initialMode = searchParams.get("mode") === "register" ? "register" : "login";
    const [mode, setMode] = useState(initialMode);

    const [departments, setDepartments] = useState(DEFAULT_DEPARTMENTS);
    const [codeRequired, setCodeRequired] = useState(false);

    const [loginId, setLoginId] = useState("");
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [employeeId, setEmployeeId] = useState("");
    const [department, setDepartment] = useState("General Civic Desk");
    const [registrationCode, setRegistrationCode] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [successMsg, setSuccessMsg] = useState("");

    const strength = evaluatePasswordStrength(password);

    useEffect(() => {
        if (!authLoading && isAuthenticated) {
            navigate(isOfficer ? "/officer" : "/", { replace: true });
        }
    }, [authLoading, isAuthenticated, isOfficer, navigate]);

    useEffect(() => {
        let active = true;
        api.get("/api/auth/departments")
            .then(({ data }) => {
                if (!active) return;
                if (Array.isArray(data?.departments) && data.departments.length > 0) {
                    setDepartments(data.departments);
                }
                setCodeRequired(Boolean(data?.officerCodeRequired));
            })
            .catch(() => {});
        return () => { active = false; };
    }, []);

    const switchMode = (nextMode) => {
        setMode(nextMode);
        setSearchParams(nextMode === "register" ? { mode: "register" } : {}, { replace: true });
        setErrorMsg("");
        setSuccessMsg("");
        setPassword("");
        setConfirmPassword("");
        setShowPassword(false);
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setErrorMsg("");
        setSuccessMsg("");

        if (!loginId.trim() || !password) {
            setErrorMsg("Please enter your official email / Employee ID and password.");
            return;
        }

        try {
            setLoading(true);
            await loginOfficer(loginId.trim(), password);
            setSuccessMsg("Authentication successful. Opening console...");
            navigate("/officer", { replace: true });
        } catch (error) {
            setErrorMsg(
                error.response?.data?.message ||
                "Invalid officer credentials. Please check and try again."
            );
        } finally {
            setLoading(false);
        }
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        setErrorMsg("");
        setSuccessMsg("");

        if (!name.trim() || !email.trim() || !phone.trim() || !employeeId.trim() || !password || !confirmPassword) {
            setErrorMsg(t("fillAllFields"));
            return;
        }
        if (codeRequired && !registrationCode.trim()) {
            setErrorMsg("Please enter your department authorization code.");
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
            setErrorMsg("Please enter a valid official email address.");
            return;
        }
        if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
            setErrorMsg("Password must be at least 8 characters and include both letters and numbers.");
            return;
        }
        if (password !== confirmPassword) {
            setErrorMsg(t("passwordsDoNotMatch"));
            return;
        }

        try {
            setLoading(true);
            await registerOfficer({
                name: name.trim(),
                email: email.trim(),
                phone: phone.trim(),
                employeeId: employeeId.trim(),
                department,
                password,
                registrationCode: registrationCode.trim()
            });
            setSuccessMsg("Officer account created. Opening console...");
            navigate("/officer", { replace: true });
        } catch (error) {
            setErrorMsg(
                error.response?.data?.message ||
                "Unable to register officer account. Please check your details."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="officer-auth-page">
            <div className="officer-auth-shell">
                <aside className="officer-brand-panel" aria-label="Officer portal overview">
                    <div className="officer-panel-badge">{t("officerBadge")}</div>

                    <div className="officer-panel-hero">
                        <div className="officer-shield-emblem" aria-hidden="true">🛡️</div>
                        <h1>{t("officerDeskTitle")}</h1>
                        <p>{t("officerDeskSub")}</p>
                    </div>

                    <ul className="officer-feature-list">
                        <li>
                            <span className="feature-dot" aria-hidden="true" />
                            <div>
                                <strong>AI-Prioritized Queue</strong>
                                <small>Automatic category, urgency &amp; department routing</small>
                            </div>
                        </li>
                        <li>
                            <span className="feature-dot" aria-hidden="true" />
                            <div>
                                <strong>Role-Scoped Access</strong>
                                <small>Separate officer directory &amp; 12-hour JWT sessions</small>
                            </div>
                        </li>
                        <li>
                            <span className="feature-dot" aria-hidden="true" />
                            <div>
                                <strong>Live Analytics &amp; Exports</strong>
                                <small>Server-side filtering, pagination &amp; safe CSV reports</small>
                            </div>
                        </li>
                    </ul>

                    <Link to="/login" className="officer-back-citizen">
                        {t("officerBackCitizen")}
                    </Link>
                </aside>

                <section className="officer-form-panel">
                    <div className="officer-amber-bar" aria-hidden="true" />

                    <div className="officer-form-header">
                        <h2>{mode === "login" ? t("officerSignIn") : t("officerRegister")}</h2>
                        <p>
                            {mode === "login"
                                ? t("officerLoginIdLabel")
                                : t("officerDeskSub")}
                        </p>
                    </div>

                    <div className="officer-mode-toggle" role="tablist" aria-label="Officer authentication mode">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === "login"}
                            className={`officer-mode-btn ${mode === "login" ? "active" : ""}`}
                            onClick={() => switchMode("login")}
                        >
                            {t("login")}
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === "register"}
                            className={`officer-mode-btn ${mode === "register" ? "active" : ""}`}
                            onClick={() => switchMode("register")}
                        >
                            {t("officerRegister")}
                        </button>
                    </div>

                    {errorMsg && (
                        <div className="auth-alert error-alert" role="alert">
                            <span className="alert-icon" aria-hidden="true">⚠️</span>
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    {successMsg && (
                        <div className="auth-alert success-alert" role="status">
                            <span className="alert-icon" aria-hidden="true">✅</span>
                            <span>{successMsg}</span>
                        </div>
                    )}

                    {mode === "login" ? (
                        <form onSubmit={handleLogin} className="auth-form" noValidate>
                            <div className="form-group">
                                <label htmlFor="officer-login-id">{t("officerLoginIdLabel")}</label>
                                <input
                                    id="officer-login-id"
                                    type="text"
                                    autoComplete="username"
                                    value={loginId}
                                    onChange={(e) => setLoginId(e.target.value)}
                                    placeholder="officer@civic.gov.in or OFF-1042"
                                    className="form-input officer-input"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="officer-login-pass">{t("password")}</label>
                                <div className="input-with-toggle-wrap">
                                    <input
                                        id="officer-login-pass"
                                        type={showPassword ? "text" : "password"}
                                        autoComplete="current-password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="Enter officer password"
                                        className="form-input officer-input input-has-toggle"
                                        required
                                    />
                                    <button
                                        type="button"
                                        className="password-toggle-btn officer-toggle"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                    >
                                        {showPassword ? "Hide" : "Show"}
                                    </button>
                                </div>
                            </div>

                            <button type="submit" className="btn-officer-submit" disabled={loading}>
                                {loading ? "..." : t("officerConsoleBtn")}
                            </button>
                        </form>
                    ) : (
                        <form onSubmit={handleRegister} className="auth-form" noValidate>
                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="officer-reg-name">{t("fullName")}</label>
                                    <input
                                        id="officer-reg-name"
                                        type="text"
                                        autoComplete="name"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="Officer full name"
                                        className="form-input officer-input"
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="officer-reg-empid">{t("officerIdLabel")}</label>
                                    <input
                                        id="officer-reg-empid"
                                        type="text"
                                        value={employeeId}
                                        onChange={(e) => setEmployeeId(e.target.value.toUpperCase())}
                                        placeholder="OFF-1042"
                                        className="form-input officer-input"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="officer-reg-email">{t("officerEmailLabel")}</label>
                                    <input
                                        id="officer-reg-email"
                                        type="email"
                                        autoComplete="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="officer@civic.gov.in"
                                        className="form-input officer-input"
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="officer-reg-phone">{t("phoneNumber")}</label>
                                    <input
                                        id="officer-reg-phone"
                                        type="tel"
                                        autoComplete="tel"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder="9876543210"
                                        className="form-input officer-input"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label htmlFor="officer-reg-dept">{t("officerDeptLabel")}</label>
                                <select
                                    id="officer-reg-dept"
                                    value={department}
                                    onChange={(e) => setDepartment(e.target.value)}
                                    className="form-input officer-input"
                                >
                                    {departments.map((dept) => (
                                        <option key={dept} value={dept}>{dept}</option>
                                    ))}
                                </select>
                            </div>

                            {codeRequired && (
                                <div className="form-group">
                                    <label htmlFor="officer-reg-code">Authorization Code</label>
                                    <input
                                        id="officer-reg-code"
                                        type="password"
                                        value={registrationCode}
                                        onChange={(e) => setRegistrationCode(e.target.value)}
                                        placeholder="Department invite code"
                                        className="form-input officer-input"
                                        required
                                    />
                                </div>
                            )}

                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="officer-reg-pass">{t("password")}</label>
                                    <div className="input-with-toggle-wrap">
                                        <input
                                            id="officer-reg-pass"
                                            type={showPassword ? "text" : "password"}
                                            autoComplete="new-password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="Min 8 chars"
                                            className="form-input officer-input input-has-toggle"
                                            required
                                        />
                                        <button
                                            type="button"
                                            className="password-toggle-btn officer-toggle"
                                            onClick={() => setShowPassword((prev) => !prev)}
                                            aria-label={showPassword ? "Hide password" : "Show password"}
                                        >
                                            {showPassword ? "Hide" : "Show"}
                                        </button>
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="officer-reg-confirm">{t("confirmPassword")}</label>
                                    <input
                                        id="officer-reg-confirm"
                                        type={showPassword ? "text" : "password"}
                                        autoComplete="new-password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder="Repeat password"
                                        className="form-input officer-input"
                                        required
                                    />
                                </div>
                            </div>

                            {password && (
                                <div className="password-strength-box" aria-live="polite">
                                    <div className="strength-bars">
                                        {[1, 2, 3, 4].map((level) => (
                                            <span
                                                key={level}
                                                className={`strength-bar ${strength.score >= level ? `strength-${strength.label.toLowerCase()}` : ""}`}
                                            />
                                        ))}
                                    </div>
                                    <div className="strength-meta">
                                        <span>Strength: <strong>{strength.label}</strong></span>
                                        <span className="strength-rules">
                                            {strength.checks.length ? "✓" : "○"} 8+ chars · {strength.checks.letter ? "✓" : "○"} letter · {strength.checks.number ? "✓" : "○"} number
                                        </span>
                                    </div>
                                </div>
                            )}

                            <button type="submit" className="btn-officer-submit" disabled={loading}>
                                {loading ? "..." : t("officerCreateBtn")}
                            </button>
                        </form>
                    )}
                </section>
            </div>
        </div>
    );
}

export default OfficerAuth;
