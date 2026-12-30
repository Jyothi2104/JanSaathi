import { Link, useLocation, useNavigate } from "react-router-dom";
import { useLanguage } from "../LanguageContext";
import { useAuth } from "../AuthContext";

function Header() {
    const location = useLocation();
    const navigate = useNavigate();
    const { currentLangCode, changeLanguage, LANGUAGES, t } = useLanguage();
    const { user, isAuthenticated, isOfficer, isCitizen, logout } = useAuth();

    const handleLogout = async () => {
        const wasOfficer = isOfficer;
        await logout();
        navigate(wasOfficer ? "/officer/login" : "/login");
    };

    const userDisplayName = user?.name || user?.employeeId || user?.username || "";
    const userInitial = userDisplayName ? userDisplayName.trim().charAt(0).toUpperCase() : "U";
    const homeTarget = isOfficer ? "/officer" : isCitizen ? "/" : "/login";

    return (
        <header className="main-header">
            <div className="header-container">
                <Link to={homeTarget} className="brand-logo">
                    <div className="brand-emblem">JS</div>
                    <div className="brand-text">
                        <span className="brand-name">{t("appName")}</span>
                        <span className="brand-tagline">{t("tagline")}</span>
                    </div>
                </Link>

                <div className="header-right">
                    <nav className="nav-links" aria-label="Main navigation">
                        {isCitizen && (
                            <Link
                                to="/"
                                className={`nav-link ${location.pathname === "/" || location.pathname === "/citizen" ? "active" : ""}`}
                            >
                                <span className="nav-icon" aria-hidden="true">🏛️</span>
                                {t("citizenPortal")}
                            </Link>
                        )}

                        {isOfficer && (
                            <Link
                                to="/officer"
                                className={`nav-link ${location.pathname === "/officer" ? "active" : ""}`}
                            >
                                <span className="nav-icon" aria-hidden="true">📊</span>
                                {t("officerPortal")}
                            </Link>
                        )}

                        {!isAuthenticated ? (
                            <>
                                <Link
                                    to="/login"
                                    className={`nav-link ${location.pathname === "/login" ? "active" : ""}`}
                                >
                                    {t("citizenPortal")}
                                </Link>
                                <Link
                                    to="/officer/login"
                                    className={`nav-link nav-link-officer ${location.pathname.startsWith("/officer") ? "active" : ""}`}
                                >
                                    {t("officerPortal")}
                                </Link>
                            </>
                        ) : (
                            <div className="header-user-menu">
                                <span className="header-user-badge" title={`${userDisplayName} (${user?.role})`}>
                                    <span className={`user-avatar ${isOfficer ? "avatar-officer" : ""}`} aria-hidden="true">
                                        {userInitial}
                                    </span>
                                    <span className="user-meta">
                                        <strong>{userDisplayName}</strong>
                                        <small>{isOfficer ? (user?.department || "Officer") : "Citizen"}</small>
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="header-logout-btn"
                                >
                                    {t("logout")}
                                </button>
                            </div>
                        )}
                    </nav>

                    <div className="global-language-selector">
                        <span className="globe-icon" aria-hidden="true">🌐</span>
                        <select
                            value={currentLangCode}
                            onChange={(e) => changeLanguage(e.target.value)}
                            className="language-dropdown"
                            aria-label={t("selectLanguage")}
                        >
                            {LANGUAGES.map((lang) => (
                                <option key={lang.code} value={lang.code}>
                                    {lang.flag} {lang.native} ({lang.name})
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>
        </header>
    );
}

export default Header;
