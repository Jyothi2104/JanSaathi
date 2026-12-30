import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useLanguage } from "./LanguageContext";
import { useAuth } from "./AuthContext";
import { evaluatePasswordStrength } from "./utils/formatters";

function CitizenAuth() {
    const { t } = useLanguage();
    const { loginCitizen, registerCitizen, isAuthenticated, isOfficer, authLoading } = useAuth();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const initialMode = searchParams.get("mode") === "register" ? "register" : "login";
    const [mode, setMode] = useState(initialMode);

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [identifier, setIdentifier] = useState("");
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

        if (!identifier.trim() || !password) {
            setErrorMsg(t("fillAllFields"));
            return;
        }

        try {
            setLoading(true);
            await loginCitizen(identifier.trim(), password);
            setSuccessMsg(t("loginSuccess"));
            navigate("/", { replace: true });
        } catch (error) {
            setErrorMsg(
                error.response?.data?.message ||
                "Invalid email/mobile number or password. Please check and try again."
            );
        } finally {
            setLoading(false);
        }
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        setErrorMsg("");
        setSuccessMsg("");

        if (!name.trim() || !email.trim() || !phone.trim() || !password || !confirmPassword) {
            setErrorMsg(t("fillAllFields"));
            return;
        }

        if (name.trim().length < 2) {
            setErrorMsg("Please enter your full name (at least 2 characters).");
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
            setErrorMsg("Please enter a valid email address.");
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
            await registerCitizen({
                name: name.trim(),
                email: email.trim(),
                phone: phone.trim(),
                password
            });
            setSuccessMsg(t("registerSuccess"));
            navigate("/", { replace: true });
        } catch (error) {
            setErrorMsg(
                error.response?.data?.message ||
                "Could not create your account. Please check your details and try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="citizen-auth-page">
            <div className="citizen-auth-container">
                <div className="citizen-auth-card">
                    <div className="tricolor-strip" aria-hidden="true" />

                    <div className="citizen-auth-header">
                        <div className="citizen-emblem">JS</div>
                        <p className="citizen-auth-eyebrow">{t("citizenPortal")}</p>
                        <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
                        <p className="citizen-auth-sub">
                            {mode === "login"
                                ? "Sign in to submit and track civic grievances in your language."
                                : "Register once to file grievances and track real-time updates."}
                        </p>
                    </div>

                    <div className="citizen-mode-tabs" role="tablist" aria-label="Citizen authentication">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === "login"}
                            className={`citizen-mode-tab ${mode === "login" ? "active" : ""}`}
                            onClick={() => switchMode("login")}
                        >
                            {t("login")}
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === "register"}
                            className={`citizen-mode-tab ${mode === "register" ? "active" : ""}`}
                            onClick={() => switchMode("register")}
                        >
                            {t("register")}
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
                                <label htmlFor="citizen-login-id">{t("emailOrPhone")}</label>
                                <input
                                    id="citizen-login-id"
                                    type="text"
                                    autoComplete="username"
                                    value={identifier}
                                    onChange={(e) => setIdentifier(e.target.value)}
                                    placeholder="you@example.com or 9876543210"
                                    className="form-input"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="citizen-login-pass">{t("password")}</label>
                                <div className="input-with-toggle-wrap">
                                    <input
                                        id="citizen-login-pass"
                                        type={showPassword ? "text" : "password"}
                                        autoComplete="current-password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="Enter your password"
                                        className="form-input input-has-toggle"
                                        required
                                    />
                                    <button
                                        type="button"
                                        className="password-toggle-btn"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                    >
                                        {showPassword ? "Hide" : "Show"}
                                    </button>
                                </div>
                            </div>

                            <button type="submit" className="btn-citizen-submit" disabled={loading}>
                                {loading ? "Signing in..." : t("login")}
                            </button>
                        </form>
                    ) : (
                        <form onSubmit={handleRegister} className="auth-form" noValidate>
                            <div className="form-group">
                                <label htmlFor="citizen-reg-name">{t("fullName")}</label>
                                <input
                                    id="citizen-reg-name"
                                    type="text"
                                    autoComplete="name"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="Enter your full name"
                                    className="form-input"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="citizen-reg-email">{t("email")}</label>
                                <input
                                    id="citizen-reg-email"
                                    type="email"
                                    autoComplete="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="you@example.com"
                                    className="form-input"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="citizen-reg-phone">{t("phoneNumber")}</label>
                                <input
                                    id="citizen-reg-phone"
                                    type="tel"
                                    autoComplete="tel"
                                    value={phone}
                                    onChange={(e) => setPhone(e.target.value)}
                                    placeholder="9876543210 or +919876543210"
                                    className="form-input"
                                    required
                                />
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="citizen-reg-pass">{t("password")}</label>
                                    <div className="input-with-toggle-wrap">
                                        <input
                                            id="citizen-reg-pass"
                                            type={showPassword ? "text" : "password"}
                                            autoComplete="new-password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="Min 8 chars"
                                            className="form-input input-has-toggle"
                                            required
                                        />
                                        <button
                                            type="button"
                                            className="password-toggle-btn"
                                            onClick={() => setShowPassword((prev) => !prev)}
                                            aria-label={showPassword ? "Hide password" : "Show password"}
                                        >
                                            {showPassword ? "Hide" : "Show"}
                                        </button>
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="citizen-reg-confirm">{t("confirmPassword")}</label>
                                    <input
                                        id="citizen-reg-confirm"
                                        type={showPassword ? "text" : "password"}
                                        autoComplete="new-password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder="Repeat password"
                                        className="form-input"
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

                            <button type="submit" className="btn-citizen-submit" disabled={loading}>
                                {loading ? "Creating account..." : t("register")}
                            </button>
                        </form>
                    )}
                </div>

                <p className="officer-switch-footer">
                    Municipal grievance officer?{" "}
                    <Link to="/officer/login">Open Officer Portal →</Link>
                </p>
            </div>
        </div>
    );
}

export default CitizenAuth;
