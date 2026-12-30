import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    PieChart,
    Pie,
    Cell,
    Tooltip,
    Legend,
    ResponsiveContainer
} from "recharts";
import api from "./api";
import { useLanguage } from "./LanguageContext";
import { useAuth } from "./AuthContext";
import {
    getCategoryLabel,
    getStatusClass,
    getStatusLabel,
    getUrgencyLabel,
    normalizeUrgencyKey
} from "./utils/formatters";

const CHART_COLORS = ["#0F766E", "#D97706", "#059669", "#BE123C", "#C2410C", "#526466"];
const PAGE_SIZE = 15;
const SCOPED_DEPARTMENTS = new Set([
    "Water Supply",
    "Electricity",
    "Roads & Infrastructure",
    "Sanitation",
    "Public Health"
]);

// Neutralize spreadsheet formula injection (CSV cells starting with = + - @ \t \r)
function csvCell(value) {
    let str = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
}

function OfficerDashboard() {
    const { t } = useLanguage();
    const { logout, user } = useAuth();
    const navigate = useNavigate();

    const hasDeptScope = Boolean(user?.department && SCOPED_DEPARTMENTS.has(user.department));
    const [scope, setScope] = useState(() => (hasDeptScope ? "mine" : "all"));
    const [remark, setRemark] = useState("");

    const [complaints, setComplaints] = useState([]);
    const [stats, setStats] = useState({
        total: 0,
        newCount: 0,
        inProgressCount: 0,
        resolvedCount: 0,
        categories: []
    });
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState("All");
    const [categoryFilter, setCategoryFilter] = useState("All");
    const [urgencyFilter, setUrgencyFilter] = useState("All");
    const [searchTerm, setSearchTerm] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ totalMatching: 0, totalPages: 1 });

    const [feedback, setFeedback] = useState(null);
    const [confirmingUpdate, setConfirmingUpdate] = useState(null);
    const [updating, setUpdating] = useState(false);

    // Debounce search input before hitting backend
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchTerm.trim());
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    const handleAuthError = useCallback(async (error) => {
        if (error.response?.status === 401 || error.response?.status === 403) {
            await logout();
            navigate("/officer/login", { replace: true });
            return true;
        }
        return false;
    }, [logout, navigate]);

    const fetchDashboardData = useCallback(async () => {
        try {
            setLoading(true);
            setFeedback(null);

            const params = { page, limit: PAGE_SIZE, scope };
            if (statusFilter !== "All") params.status = statusFilter;
            if (scope !== "mine" && categoryFilter !== "All") params.category = categoryFilter;
            if (urgencyFilter !== "All") params.urgency = urgencyFilter;
            if (debouncedSearch) params.search = debouncedSearch;

            const [listRes, statsRes] = await Promise.all([
                api.get("/api/complaints", { params }),
                api.get("/api/complaints/stats", { params: { scope } })
            ]);

            setComplaints(Array.isArray(listRes.data) ? listRes.data : []);
            const totalMatching = parseInt(listRes.headers?.["x-total-count"] || "0", 10) || (Array.isArray(listRes.data) ? listRes.data.length : 0);
            const totalPages = Math.max(1, parseInt(listRes.headers?.["x-total-pages"] || "1", 10) || 1);
            setPagination({ totalMatching, totalPages });
            setStats(statsRes.data || {
                total: 0,
                newCount: 0,
                inProgressCount: 0,
                resolvedCount: 0,
                categories: []
            });
        } catch (error) {
            if (!(await handleAuthError(error))) {
                setFeedback({
                    type: "error",
                    text: error.response?.data?.message || "Failed to load complaints directory."
                });
            }
        } finally {
            setLoading(false);
        }
    }, [page, scope, statusFilter, categoryFilter, urgencyFilter, debouncedSearch, handleAuthError]);

    useEffect(() => {
        let active = true;

        async function loadInitial() {
            const params = { page, limit: PAGE_SIZE, scope };
            if (statusFilter !== "All") params.status = statusFilter;
            if (scope !== "mine" && categoryFilter !== "All") params.category = categoryFilter;
            if (urgencyFilter !== "All") params.urgency = urgencyFilter;
            if (debouncedSearch) params.search = debouncedSearch;

            try {
                const [listRes, statsRes] = await Promise.all([
                    api.get("/api/complaints", { params }),
                    api.get("/api/complaints/stats", { params: { scope } })
                ]);
                if (!active) return;
                setComplaints(Array.isArray(listRes.data) ? listRes.data : []);
                const totalMatching = parseInt(listRes.headers?.["x-total-count"] || "0", 10) || (Array.isArray(listRes.data) ? listRes.data.length : 0);
                const totalPages = Math.max(1, parseInt(listRes.headers?.["x-total-pages"] || "1", 10) || 1);
                setPagination({ totalMatching, totalPages });
                setStats(statsRes.data || {
                    total: 0,
                    newCount: 0,
                    inProgressCount: 0,
                    resolvedCount: 0,
                    categories: []
                });
                setFeedback(null);
            } catch (error) {
                if (!active) return;
                if (!(await handleAuthError(error))) {
                    setFeedback({
                        type: "error",
                        text: error.response?.data?.message || "Failed to load complaints directory."
                    });
                }
            } finally {
                if (active) setLoading(false);
            }
        }

        loadInitial();
        return () => {
            active = false;
        };
    }, [page, scope, statusFilter, categoryFilter, urgencyFilter, debouncedSearch, handleAuthError]);

    // Close modal on Escape key
    useEffect(() => {
        if (!confirmingUpdate) return;
        const onKeyDown = (e) => {
            if (e.key === "Escape" && !updating) {
                setConfirmingUpdate(null);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [confirmingUpdate, updating]);

    const handleLogout = async () => {
        await logout();
        navigate("/officer/login");
    };

    const handleExportCsv = () => {
        if (complaints.length === 0) return;
        const headers = ["Tracking Code", "Citizen", "Complaint", "Language", "Category", "Urgency", "Department", "Status", "Created At"];
        const rows = complaints.map((c) => [
            csvCell(c.trackingCode || c._id),
            csvCell(c.citizenName || "Guest Citizen"),
            csvCell(c.complaintText),
            csvCell(c.language),
            csvCell(c.category),
            csvCell(c.urgency),
            csvCell(c.department),
            csvCell(c.status),
            csvCell(c.createdAt ? new Date(c.createdAt).toISOString() : "")
        ].join(","));

        const csvContent = [headers.map(csvCell).join(","), ...rows].join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `jansaathi-complaints-page-${page}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    };

    const triggerStatusConfirm = (id, newStatus) => {
        setRemark("");
        setConfirmingUpdate({ id, status: newStatus });
    };

    const executeStatusUpdate = async () => {
        if (!confirmingUpdate) return;
        const { id, status } = confirmingUpdate;

        try {
            setUpdating(true);
            await api.patch(`/api/complaints/${encodeURIComponent(id)}/status`, {
                status,
                note: remark.trim()
            });
            setConfirmingUpdate(null);
            setRemark("");
            setFeedback({ type: "success", text: `Complaint #${id} updated to "${status}".` });
            await fetchDashboardData();
        } catch (error) {
            if (!(await handleAuthError(error))) {
                setFeedback({
                    type: "error",
                    text: error.response?.data?.message || "Failed to update complaint status."
                });
            }
        } finally {
            setUpdating(false);
        }
    };

    const chartData = stats.categories || [];

    return (
        <div className="officer-dashboard-page">
            <div className="dashboard-top-bar">
                <div>
                    <h2>{t("officerTitle")}</h2>
                    <p className="dashboard-sub">{t("officerSubtitle")}</p>
                </div>

                <div className="dashboard-actions">
                    {hasDeptScope && (
                        <div className="scope-toggle" role="group" aria-label="Department view scope">
                            <button
                                type="button"
                                className={`scope-btn ${scope === "mine" ? "active" : ""}`}
                                onClick={() => { setScope("mine"); setCategoryFilter("All"); setPage(1); }}
                            >
                                {t("myDepartmentScope")} ({user.department})
                            </button>
                            <button
                                type="button"
                                className={`scope-btn ${scope === "all" ? "active" : ""}`}
                                onClick={() => { setScope("all"); setPage(1); }}
                            >
                                {t("allDepartmentsScope")}
                            </button>
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={handleExportCsv}
                        className="btn-refresh"
                        disabled={loading || complaints.length === 0}
                    >
                        ⬇ {t("exportCsvBtn")}
                    </button>
                    <button type="button" onClick={fetchDashboardData} className="btn-refresh" disabled={loading}>
                        {loading ? "..." : `↻ ${t("refreshBtn")}`}
                    </button>
                    <button type="button" onClick={handleLogout} className="btn-logout">
                        {t("logout")}
                    </button>
                </div>
            </div>

            <main className="dashboard-main">
                {feedback && (
                    <div
                        className={`inline-banner banner-${feedback.type}`}
                        role={feedback.type === "error" ? "alert" : "status"}
                    >
                        <span>{feedback.text}</span>
                        <button
                            type="button"
                            className="banner-close"
                            onClick={() => setFeedback(null)}
                            aria-label="Dismiss message"
                        >
                            ×
                        </button>
                    </div>
                )}

                {/* Statistics Overview Grid (always reflects all complaints) */}
                <section className="metrics-grid">
                    <div className="metric-card">
                        <span className="metric-label">{t("totalComplaints")}</span>
                        <span className="metric-value">{stats.total}</span>
                    </div>

                    <div className="metric-card metric-new">
                        <span className="metric-label">{t("pendingCount")}</span>
                        <span className="metric-value">{stats.newCount}</span>
                    </div>

                    <div className="metric-card metric-progress">
                        <span className="metric-label">{t("inProgressCount")}</span>
                        <span className="metric-value">{stats.inProgressCount}</span>
                    </div>

                    <div className="metric-card metric-resolved">
                        <span className="metric-label">{t("resolvedCount")}</span>
                        <span className="metric-value">{stats.resolvedCount}</span>
                    </div>
                </section>

                {/* Category Visualization Chart */}
                <section className="dashboard-section chart-section">
                    <h3>{t("categoryChartTitle")}</h3>

                    {chartData.length > 0 ? (
                        <div className="chart-container">
                            <ResponsiveContainer width="100%" height={260}>
                                <PieChart>
                                    <Pie
                                        data={chartData}
                                        dataKey="value"
                                        nameKey="name"
                                        cx="50%"
                                        cy="50%"
                                        outerRadius={95}
                                        innerRadius={45}
                                        paddingAngle={3}
                                        label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                                    >
                                        {chartData.map((entry, index) => (
                                            <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                    <Legend />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    ) : (
                        <p className="empty-chart-text">No category data available.</p>
                    )}
                </section>

                {/* Search & Filter Toolbar */}
                <section className="dashboard-section directory-section">
                    <div className="directory-header">
                        <h3>{t("allComplaintsTitle")}</h3>

                        <div className="toolbar-controls">
                            <input
                                type="text"
                                aria-label={t("searchPlaceholder")}
                                placeholder={t("searchPlaceholder")}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="search-input"
                            />

                            <select
                                aria-label={t("filterStatus")}
                                value={statusFilter}
                                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                                className="filter-select"
                            >
                                <option value="All">{t("filterStatus")}: All</option>
                                <option value="New">{t("statusNew")}</option>
                                <option value="In Progress">{t("statusInProgress")}</option>
                                <option value="Resolved">{t("statusResolved")}</option>
                            </select>

                            {scope !== "mine" && (
                                <select
                                    aria-label={t("filterCategory")}
                                    value={categoryFilter}
                                    onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
                                    className="filter-select"
                                >
                                    <option value="All">{t("filterCategory")}: All</option>
                                    <option value="water">{t("catWater")}</option>
                                    <option value="electricity">{t("catElectricity")}</option>
                                    <option value="roads">{t("catRoads")}</option>
                                    <option value="sanitation">{t("catSanitation")}</option>
                                    <option value="health">{t("catHealth")}</option>
                                    <option value="other">{t("catOther")}</option>
                                </select>
                            )}

                            <select
                                aria-label="Filter Urgency"
                                value={urgencyFilter}
                                onChange={(e) => { setUrgencyFilter(e.target.value); setPage(1); }}
                                className="filter-select"
                            >
                                <option value="All">Urgency: All</option>
                                <option value="low">{t("urgencyLow")}</option>
                                <option value="medium">{t("urgencyMedium")}</option>
                                <option value="high">{t("urgencyHigh")}</option>
                            </select>
                        </div>
                    </div>

                    {loading ? (
                        <div className="loading-box">
                            <p>Loading grievances directory...</p>
                        </div>
                    ) : complaints.length === 0 ? (
                        <div className="empty-box">
                            <p>{t("noData")}</p>
                        </div>
                    ) : (
                        <div className="table-responsive">
                            <table className="complaints-table">
                                <thead>
                                    <tr>
                                        <th>{t("tableColId")}</th>
                                        <th>{t("tableColCitizen")}</th>
                                        <th>{t("tableColComplaint")}</th>
                                        <th>{t("languageLabel")}</th>
                                        <th>{t("categoryLabel")}</th>
                                        <th>{t("tableColUrgency")}</th>
                                        <th>{t("tableColDept")}</th>
                                        <th>{t("tableColStatus")}</th>
                                        <th>{t("tableColAction")}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {complaints.map((c) => {
                                        const complaintKey = c.trackingCode || c._id;
                                        return (
                                            <tr key={c._id || complaintKey}>
                                                <td className="code-cell">
                                                    <strong>{c.trackingCode || String(c._id).slice(-6)}</strong>
                                                </td>

                                                <td>{c.citizenName || "Guest Citizen"}</td>

                                                <td className="desc-cell">
                                                    <p className="complaint-text-snippet">{c.complaintText}</p>
                                                    {c.reply && (
                                                        <span className="reply-preview">Reply: {c.reply}</span>
                                                    )}
                                                </td>

                                                <td>{c.language}</td>

                                                <td>
                                                    <span className="cat-chip">{getCategoryLabel(c.category, t)}</span>
                                                </td>

                                                <td>
                                                    <span className={`urgency-badge urgency-${normalizeUrgencyKey(c.urgency)}`}>
                                                        {getUrgencyLabel(c.urgency, t)}
                                                    </span>
                                                </td>

                                                <td>{c.department}</td>

                                                <td>
                                                    <span className={`status-badge ${getStatusClass(c.status)}`}>
                                                        {getStatusLabel(c.status, t)}
                                                    </span>
                                                </td>

                                                <td className="action-cell">
                                                    <div className="action-buttons">
                                                        {c.status !== "In Progress" && (
                                                            <button
                                                                onClick={() => triggerStatusConfirm(complaintKey, "In Progress")}
                                                                className="btn-status-progress"
                                                            >
                                                                {c.status === "Resolved" ? t("reopenBtn") : t("markInProgress")}
                                                            </button>
                                                        )}

                                                        {c.status !== "Resolved" && (
                                                            <button
                                                                onClick={() => triggerStatusConfirm(complaintKey, "Resolved")}
                                                                className="btn-status-resolve"
                                                            >
                                                                {t("markResolved")}
                                                            </button>
                                                        )}

                                                        {c.status === "Resolved" && (
                                                            <span className="resolved-check">✓ Complete</span>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                            <div className="pagination-bar">
                                <span className="pagination-summary">
                                    Showing {complaints.length} of {pagination.totalMatching} · Page {page} of {pagination.totalPages}
                                </span>
                                <div className="pagination-controls">
                                    <button
                                        type="button"
                                        className="btn-refresh"
                                        disabled={page <= 1 || loading}
                                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                                    >
                                        ← {t("previousPage")}
                                    </button>
                                    <button
                                        type="button"
                                        className="btn-refresh"
                                        disabled={page >= pagination.totalPages || loading}
                                        onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                                    >
                                        {t("nextPage")} →
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </section>
            </main>

            {confirmingUpdate && (
                <div
                    className="modal-overlay"
                    onClick={() => !updating && setConfirmingUpdate(null)}
                >
                    <div
                        className="modal-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="confirm-modal-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h4 id="confirm-modal-title">{t("confirmUpdateTitle")}</h4>
                        <p>
                            Are you sure you want to change the status of complaint <strong>#{confirmingUpdate.id}</strong> to <strong>&quot;{confirmingUpdate.status}&quot;</strong>?
                        </p>

                        <div className="form-group remark-group">
                            <label htmlFor="officer-remark-input">{t("officerRemarkLabel")}</label>
                            <textarea
                                id="officer-remark-input"
                                rows="3"
                                maxLength={400}
                                value={remark}
                                onChange={(e) => setRemark(e.target.value)}
                                placeholder={t("officerRemarkPlaceholder")}
                                className="form-input"
                            />
                        </div>

                        <div className="modal-actions">
                            <button
                                onClick={() => setConfirmingUpdate(null)}
                                className="btn-modal-cancel"
                                disabled={updating}
                            >
                                {t("cancelBtn")}
                            </button>
                            <button
                                onClick={executeStatusUpdate}
                                className="btn-modal-confirm"
                                disabled={updating}
                            >
                                {updating ? "..." : t("confirmUpdateBtn")}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default OfficerDashboard;
