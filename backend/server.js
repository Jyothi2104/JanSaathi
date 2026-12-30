const express = require("express");
const cors = require("cors");
require("dotenv").config();

if (process.env.CUSTOM_DNS_SERVERS) {
    const dns = require("dns");
    const servers = process.env.CUSTOM_DNS_SERVERS
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    if (servers.length > 0) {
        dns.setServers(servers);
    }
}

const { connectDB, closeDB } = require("./database");
const { securityHeaders } = require("./middleware/security");
const complaintRoutes = require("./routes/complaintRoutes");
const authRoutes = require("./routes/authRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

app.disable("x-powered-by");
app.use(securityHeaders);

const allowedOrigins = (
    process.env.CORS_ORIGINS ||
    "http://localhost:5173,http://127.0.0.1:5173,https://jan-saathi-one.vercel.app"
)
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

app.use(cors({
    origin(origin, callback) {
        // Allow server-to-server / curl / health checks without Origin header
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error("CORS policy: Origin not allowed"));
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["X-Total-Count", "X-Total-Pages", "X-Page", "X-RateLimit-Remaining"]
}));

app.use(express.json({ limit: "64kb" }));

app.get("/", (_req, res) => {
    res.json({
        status: "ok",
        service: "JanSaathi API",
        message: "JanSaathi backend is running!"
    });
});

app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/api/auth", authRoutes);
app.use("/api/complaints", complaintRoutes);

// 404 handler for unknown API routes
app.use((req, res) => {
    res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Centralized error handler (handles CORS and malformed JSON cleanly)
app.use((err, _req, res, _next) => {
    if (err?.type === "entity.parse.failed") {
        return res.status(400).json({ message: "Invalid JSON request body" });
    }
    if (err?.message?.startsWith("CORS policy")) {
        return res.status(403).json({ message: err.message });
    }
    console.error("Unhandled server error:", err);
    res.status(500).json({ message: "Internal server error" });
});

async function startServer() {
    await connectDB();

    const server = app.listen(PORT, () => {
        console.log(`JanSaathi backend running on http://localhost:${PORT}`);
    });

    const shutdown = async () => {
        console.log("Shutting down JanSaathi backend...");
        server.close(async () => {
            await closeDB();
            process.exit(0);
        });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
}

startServer();
