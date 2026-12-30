import { useLanguage } from "../LanguageContext";
import { getStatusLabel } from "../utils/formatters";

const STEPS = ["New", "In Progress", "Resolved"];

function formatDateTime(value) {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString(undefined, {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function StatusTimeline({ complaint }) {
    const { t } = useLanguage();
    const currentStatus = complaint?.status || "New";
    const activeIndex = Math.max(0, STEPS.indexOf(currentStatus));

    // Use real MongoDB statusHistory when present; synthesize gracefully for legacy records
    const entries = Array.isArray(complaint?.statusHistory) && complaint.statusHistory.length > 0
        ? complaint.statusHistory
        : [
            {
                status: "New",
                note: "Grievance registered and routed for department review.",
                updatedBy: "System",
                updatedAt: complaint?.createdAt
            },
            ...(currentStatus !== "New"
                ? [{
                    status: currentStatus,
                    note: complaint?.officerNote || "",
                    updatedBy: complaint?.updatedBy || "Officer",
                    updatedAt: complaint?.updatedAt
                }]
                : [])
        ];

    return (
        <div className="status-timeline-wrap">
            <span className="timeline-heading">{t("timelineTitle")}</span>

            <div className="timeline-stepper" aria-label={t("timelineTitle")}>
                {STEPS.map((step, idx) => {
                    const done = idx <= activeIndex;
                    return (
                        <div key={step} className={`timeline-step ${done ? "done" : ""} ${idx === activeIndex ? "current" : ""}`}>
                            <div className="step-node">{done ? "✓" : idx + 1}</div>
                            <span className="step-label">{getStatusLabel(step, t)}</span>
                        </div>
                    );
                })}
            </div>

            {entries.length > 0 && (
                <ul className="timeline-events">
                    {[...entries].reverse().map((entry, idx) => (
                        <li key={`${entry.status}-${entry.updatedAt || idx}`} className="timeline-event">
                            <span className="event-dot" aria-hidden="true" />
                            <div className="event-body">
                                <div className="event-top">
                                    <strong>{getStatusLabel(entry.status, t)}</strong>
                                    {entry.updatedAt && (
                                        <span className="event-time">{formatDateTime(entry.updatedAt)}</span>
                                    )}
                                </div>
                                {entry.note && <p className="event-note">{entry.note}</p>}
                                {entry.updatedBy && (
                                    <small className="event-actor">— {entry.updatedBy}</small>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export default StatusTimeline;
