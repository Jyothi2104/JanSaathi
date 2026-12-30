import { useCallback, useEffect, useRef, useState } from "react";
import api from "./api";
import { useLanguage } from "./LanguageContext";
import { useAuth } from "./AuthContext";
import StatusTimeline from "./components/StatusTimeline";
import {
    getCategoryLabel,
    getStatusClass,
    getStatusLabel,
    getUrgencyLabel,
    normalizeUrgencyKey
} from "./utils/formatters";

const CATEGORIES = [
    { key: "catWater", val: "Water", icon: "💧" },
    { key: "catElectricity", val: "Electricity", icon: "⚡" },
    { key: "catRoads", val: "Roads", icon: "🛣️" },
    { key: "catSanitation", val: "Sanitation", icon: "🧹" },
    { key: "catHealth", val: "Health", icon: "🏥" },
    { key: "catOther", val: "Other", icon: "📋" }
];

function CitizenPage() {
    const { t, activeLanguage } = useLanguage();
    const { isCitizen, user } = useAuth();

    const [complaintText, setComplaintText] = useState("");
    const [category, setCategory] = useState("Water");
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [listening, setListening] = useState(false);
    const [feedback, setFeedback] = useState(null); // { type: "error" | "success" | "info", text: string }
    const [copiedCode, setCopiedCode] = useState("");

    // Tracking tool state
    const [trackingCodeInput, setTrackingCodeInput] = useState("");
    const [trackedComplaint, setTrackedComplaint] = useState(null);
    const [trackingLoading, setTrackingLoading] = useState(false);
    const [trackingError, setTrackingError] = useState("");

    // Citizen's own complaints history (when signed in)
    const [myComplaints, setMyComplaints] = useState([]);
    const [myLoading, setMyLoading] = useState(false);

    const recognitionRef = useRef(null);
    const finalTranscriptRef = useRef("");

    const fetchMyComplaints = useCallback(async () => {
        if (!isCitizen) {
            setMyComplaints([]);
            return;
        }
        try {
            setMyLoading(true);
            const { data } = await api.get("/api/complaints/my");
            setMyComplaints(Array.isArray(data) ? data : []);
        } catch {
            setMyComplaints([]);
        } finally {
            setMyLoading(false);
        }
    }, [isCitizen]);

    useEffect(() => {
        if (!isCitizen) {
            return;
        }
        let active = true;
        api.get("/api/complaints/my")
            .then(({ data }) => {
                if (active) {
                    setMyComplaints(Array.isArray(data) ? data : []);
                }
            })
            .catch(() => {
                if (active) {
                    setMyComplaints([]);
                }
            });
        return () => {
            active = false;
        };
    }, [isCitizen]);

    useEffect(() => {
        return () => {
            if (recognitionRef.current) {
                try {
                    recognitionRef.current.stop();
                } catch {
                    // ignore cleanup error
                }
            }
        };
    }, []);

    const showFeedback = (type, text) => {
        setFeedback({ type, text });
    };

    const startVoiceInput = () => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!SpeechRecognition) {
            showFeedback("error", t("speechNotSupported"));
            return;
        }

        if (listening && recognitionRef.current) {
            recognitionRef.current.stop();
            return;
        }

        setFeedback(null);
        finalTranscriptRef.current = complaintText ? `${complaintText.trim()} ` : "";

        const recognition = new SpeechRecognition();
        recognitionRef.current = recognition;
        recognition.lang = activeLanguage?.speechLang || "en-IN";
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => setListening(true);

        recognition.onresult = (event) => {
            let interim = "";
            let finalChunk = finalTranscriptRef.current;

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const segment = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    finalChunk += `${segment.trim()} `;
                } else {
                    interim += segment;
                }
            }

            finalTranscriptRef.current = finalChunk;
            setComplaintText(`${finalChunk}${interim}`.slice(0, 2000));
        };

        recognition.onerror = (event) => {
            setListening(false);
            if (event.error === "not-allowed") {
                showFeedback("error", "Microphone permission denied. Please allow microphone access in your browser.");
            } else if (event.error === "no-speech") {
                showFeedback("info", "No speech detected. Please speak clearly and try again.");
            } else if (event.error !== "aborted") {
                showFeedback("error", `Voice input error: ${event.error}`);
            }
        };

        recognition.onend = () => {
            setListening(false);
            recognitionRef.current = null;
        };

        try {
            recognition.start();
        } catch {
            setListening(false);
            showFeedback("error", "Could not start voice recognition. Please try again.");
        }
    };

    const submitComplaint = async (e) => {
        e.preventDefault();
        setFeedback(null);

        const trimmed = complaintText.trim();
        if (!trimmed) {
            showFeedback("error", t("fillAllFields"));
            return;
        }
        if (trimmed.length < 10) {
            showFeedback("error", "Please describe your issue in at least 10 characters.");
            return;
        }

        try {
            setLoading(true);
            setResult(null);

            const response = await api.post("/api/complaints", {
                complaintText: trimmed,
                category,
                language: activeLanguage?.name || "English"
            });

            setResult(response.data.complaint);
            setComplaintText("");
            showFeedback("success", t("complaintSuccess"));

            if (isCitizen) {
                fetchMyComplaints();
            }
        } catch (error) {
            showFeedback(
                "error",
                error.response?.data?.message ||
                "Failed to process complaint. Please verify backend connection."
            );
        } finally {
            setLoading(false);
        }
    };

    const handleCopyTrackingCode = async (code) => {
        if (!code) return;
        try {
            await navigator.clipboard.writeText(code);
            setCopiedCode(code);
            setTimeout(() => setCopiedCode(""), 2000);
        } catch {
            showFeedback("info", `Copy failed — please note your code: ${code}`);
        }
    };

    const handleTrackComplaint = async (e) => {
        e.preventDefault();
        const code = trackingCodeInput.trim().toUpperCase();
        if (!code) return;

        try {
            setTrackingLoading(true);
            setTrackingError("");
            setTrackedComplaint(null);

            const response = await api.get(`/api/complaints/track/${encodeURIComponent(code)}`);
            setTrackedComplaint(response.data);
        } catch (error) {
            setTrackingError(
                error.response?.data?.message || t("notFound")
            );
        } finally {
            setTrackingLoading(false);
        }
    };

    return (
        <div className="citizen-page">
            <main className="main-container">
                <section className="welcome-section">
                    <p className="eyebrow">🏛️ {t("citizenPortal")}</p>
                    <h2>{t("reportIssueTitle")}</h2>
                    <p className="welcome-desc">{t("reportSubtitle")}</p>
                    {isCitizen && user?.name && (
                        <p className="signed-in-pill">
                            Signed in as <strong>{user.name}</strong> — your submitted complaints are saved to your account.
                        </p>
                    )}
                </section>

                {/* Inline Feedback Banner */}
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

                {/* Complaint Submission Card */}
                <section className="complaint-card">
                    <div className="card-header">
                        <div>
                            <h3>{t("reportIssueTitle")}</h3>
                            <p className="card-sub">
                                Select category and describe your issue using voice or text in {activeLanguage?.native || "your language"}.
                            </p>
                        </div>
                    </div>

                    <form onSubmit={submitComplaint}>
                        <div className="category-selection-box">
                            <span className="input-label" id="category-group-label">{t("selectCategory")}</span>
                            <div className="category-pills" role="radiogroup" aria-labelledby="category-group-label">
                                {CATEGORIES.map((catItem) => (
                                    <button
                                        key={catItem.val}
                                        type="button"
                                        role="radio"
                                        aria-checked={category === catItem.val}
                                        className={`category-pill ${category === catItem.val ? "selected" : ""}`}
                                        onClick={() => setCategory(catItem.val)}
                                    >
                                        <span className="pill-icon" aria-hidden="true">{catItem.icon}</span>
                                        <span>{t(catItem.key)}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="form-group">
                            <label htmlFor="complaint-textarea" className="sr-only">
                                {t("complaintPlaceholder")}
                            </label>
                            <textarea
                                id="complaint-textarea"
                                className="complaint-input"
                                value={complaintText}
                                onChange={(e) => setComplaintText(e.target.value.slice(0, 2000))}
                                placeholder={t("complaintPlaceholder")}
                                rows="5"
                                maxLength={2000}
                            />

                            <div className="input-footer">
                                <span className="input-hint">
                                    {complaintText.length} / 2000 characters
                                </span>

                                <button
                                    type="button"
                                    className={listening ? "voice-button listening" : "voice-button"}
                                    onClick={startVoiceInput}
                                    disabled={loading}
                                >
                                    <span className="voice-icon" aria-hidden="true">🎤</span>
                                    {listening ? t("listeningText") : t("voiceBtnText")}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="submit-button"
                            disabled={loading}
                        >
                            {loading ? t("submitting") : t("submitBtn")}
                        </button>
                    </form>
                </section>

                {/* AI Submission Result Section */}
                {result && (
                    <section className="result-section" aria-live="polite">
                        <div className="result-header">
                            <div>
                                <p className="eyebrow">✅ {t("complaintSuccess")}</p>
                                <h2>{t("aiSummaryTitle")}</h2>
                                {result.trackingCode && (
                                    <div className="tracking-code-row">
                                        <p className="tracking-code-text">
                                            {t("trackingIdLabel")}: <strong>{result.trackingCode}</strong>
                                        </p>
                                        <button
                                            type="button"
                                            className="btn-copy-code"
                                            onClick={() => handleCopyTrackingCode(result.trackingCode)}
                                        >
                                            {copiedCode === result.trackingCode ? t("copied") : t("copyCode")}
                                        </button>
                                    </div>
                                )}
                            </div>

                            <span className={`status-badge ${getStatusClass(result.status)}`}>
                                {getStatusLabel(result.status, t)}
                            </span>
                        </div>

                        <div className="analysis-grid">
                            <div className="analysis-item">
                                <span>{t("categoryLabel")}</span>
                                <strong>{getCategoryLabel(result.category, t)}</strong>
                            </div>

                            <div className="analysis-item">
                                <span>{t("urgencyLabel")}</span>
                                <strong className={`urgency-text urgency-${normalizeUrgencyKey(result.urgency)}`}>
                                    {getUrgencyLabel(result.urgency, t)}
                                </strong>
                            </div>

                            <div className="analysis-item">
                                <span>{t("deptLabel")}</span>
                                <strong>{result.department}</strong>
                            </div>
                        </div>

                        <div className="ai-response">
                            <span>{t("aiReplyLabel")}</span>
                            <p>{result.reply}</p>
                        </div>
                    </section>
                )}

                {/* Signed-in Citizen History */}
                {isCitizen && (
                    <section className="complaint-card my-complaints-card">
                        <div className="tracking-header-row">
                            <div>
                                <h3>{t("myComplaintsTitle")}</h3>
                                <p className="section-desc">{t("myComplaintsSub")}</p>
                            </div>
                            <button
                                type="button"
                                onClick={fetchMyComplaints}
                                className="btn-refresh"
                                disabled={myLoading}
                            >
                                {myLoading ? "..." : `↻ ${t("refreshBtn")}`}
                            </button>
                        </div>

                        {myLoading ? (
                            <p className="empty-chart-text">Loading your grievances...</p>
                        ) : myComplaints.length === 0 ? (
                            <p className="empty-chart-text">You haven&apos;t submitted any grievances under this account yet.</p>
                        ) : (
                            <div className="my-complaints-list">
                                {myComplaints.map((item) => (
                                    <div key={item.trackingCode} className="my-complaint-item">
                                        <div className="tracked-result-header">
                                            <div>
                                                <strong>{item.trackingCode}</strong>
                                                <p className="tracked-complaint-snippet">{item.complaintText}</p>
                                            </div>
                                            <span className={`status-badge ${getStatusClass(item.status)}`}>
                                                {getStatusLabel(item.status, t)}
                                            </span>
                                        </div>
                                        <div className="tracked-details-grid">
                                            <div><span>{t("categoryLabel")}:</span> <strong>{getCategoryLabel(item.category, t)}</strong></div>
                                            <div>
                                                <span>{t("urgencyLabel")}:</span>{" "}
                                                <strong className={`urgency-text urgency-${normalizeUrgencyKey(item.urgency)}`}>
                                                    {getUrgencyLabel(item.urgency, t)}
                                                </strong>
                                            </div>
                                            <div><span>{t("deptLabel")}:</span> <strong>{item.department}</strong></div>
                                        </div>
                                        <details className="timeline-details">
                                            <summary>{t("timelineTitle")}</summary>
                                            <StatusTimeline complaint={item} />
                                        </details>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {/* Complaint Tracking Tool Section */}
                <section className="complaint-card tracking-card" id="track-section">
                    <div className="tracking-header-text">
                        <h3>🔍 {t("trackTitle")}</h3>
                        <p className="section-desc">{t("trackSubtitle")}</p>
                    </div>

                    <form onSubmit={handleTrackComplaint} className="tracking-form">
                        <label htmlFor="tracking-code-input" className="sr-only">
                            {t("trackingIdLabel")}
                        </label>
                        <input
                            id="tracking-code-input"
                            type="text"
                            value={trackingCodeInput}
                            onChange={(e) => setTrackingCodeInput(e.target.value.toUpperCase())}
                            placeholder={t("enterCodePlaceholder")}
                            className="tracking-input"
                            maxLength={20}
                        />
                        <button type="submit" className="track-button" disabled={trackingLoading}>
                            {trackingLoading ? "..." : t("trackBtn")}
                        </button>
                    </form>

                    {trackingError && (
                        <p className="tracking-error" role="alert">{trackingError}</p>
                    )}

                    {trackedComplaint && (
                        <div className="tracked-result-box" aria-live="polite">
                            <div className="tracked-result-header">
                                <div>
                                    <strong>{t("trackingIdLabel")}: {trackedComplaint.trackingCode}</strong>
                                    <p className="tracked-complaint-snippet">{trackedComplaint.complaintText}</p>
                                </div>
                                <span className={`status-badge ${getStatusClass(trackedComplaint.status)}`}>
                                    {getStatusLabel(trackedComplaint.status, t)}
                                </span>
                            </div>
                            <div className="tracked-details-grid">
                                <div><span>{t("deptLabel")}:</span> <strong>{trackedComplaint.department}</strong></div>
                                <div><span>{t("categoryLabel")}:</span> <strong>{getCategoryLabel(trackedComplaint.category, t)}</strong></div>
                                <div>
                                    <span>{t("urgencyLabel")}:</span>{" "}
                                    <strong className={`urgency-text urgency-${normalizeUrgencyKey(trackedComplaint.urgency)}`}>
                                        {getUrgencyLabel(trackedComplaint.urgency, t)}
                                    </strong>
                                </div>
                                <div><span>{t("languageLabel")}:</span> <strong>{trackedComplaint.language}</strong></div>
                            </div>
                            {trackedComplaint.reply && (
                                <div className="tracked-reply">
                                    <span>{t("aiReplyLabel")}:</span>
                                    <p>{trackedComplaint.reply}</p>
                                </div>
                            )}
                            <StatusTimeline complaint={trackedComplaint} />
                        </div>
                    )}
                </section>
            </main>

            <footer className="footer">
                <p>{t("appName")} · {t("tagline")}</p>
                <p className="privacy-notice">{t("noticeText")}</p>
            </footer>
        </div>
    );
}

export default CitizenPage;
