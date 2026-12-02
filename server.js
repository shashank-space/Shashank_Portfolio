const http = require("node:http");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { deliverInquiryEmail } = require("./lib/mailer");

const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, "data");
const DB_PATH = path.join(DATA_DIR, "db.json");

/* =========================
   LOAD .ENV IF PRESENT
========================= */

function loadEnvFile() {
    const envPath = path.join(ROOT_DIR, ".env");
    if (!fs.existsSync(envPath)) return;

    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eqIndex = line.indexOf("=");
        if (eqIndex <= 0) continue;
        const key = line.slice(0, eqIndex).trim();
        let value = line.slice(eqIndex + 1).trim();
        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }
        if (!(key in process.env)) {
            process.env[key] = value;
        }
    }
}

loadEnvFile();

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || "shashank-admin-2026";
const OWNER_EMAIL = process.env.OWNER_EMAIL || "shashankshekharprakash01@gmail.com";
const FORMSPREE_ENDPOINT =
    process.env.FORMSPREE_ENDPOINT !== undefined
        ? process.env.FORMSPREE_ENDPOINT
        : "https://formspree.io/f/mzdwynbp";

function getMailConfig() {
    return {
        ownerEmail: process.env.OWNER_EMAIL || OWNER_EMAIL,
        smtpHost: process.env.SMTP_HOST || "smtp.gmail.com",
        smtpPort: Number(process.env.SMTP_PORT) || 465,
        smtpUser: process.env.SMTP_USER || OWNER_EMAIL,
        smtpPass: process.env.SMTP_PASS || "",
        smtpFrom: process.env.SMTP_FROM || process.env.SMTP_USER || OWNER_EMAIL,
        smtpRejectUnauthorized: process.env.SMTP_REJECT_UNAUTHORIZED !== "false",
        resendApiKey: process.env.RESEND_API_KEY || "",
        resendFrom: process.env.RESEND_FROM || "",
        formspreeEndpoint:
            process.env.FORMSPREE_ENDPOINT !== undefined
                ? process.env.FORMSPREE_ENDPOINT
                : FORMSPREE_ENDPOINT
    };
}

/* =========================
   STATIC & SECURITY CONFIG
========================= */

const MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon"
};

const BLOCKED_STATIC_PREFIXES = ["/data/", "/lib/", "/.env", "/server.js", "/package.json", "/.git"];

const DEFAULT_DB = {
    visits: 0,
    projectLikes: {
        "amdox-erp": 0,
        "ar-face-filters": 0,
        "social-platform": 0,
        "blogging-platform": 0,
        "ecommerce-react": 0,
        "task-api-mongodb": 0,
        portfolio: 0,
        "task-manager": 0,
        "weather-dashboard": 0,
        "ecommerce-landing": 0,
        "currency-converter": 0,
        calculator: 0,
        "tic-tac-toe": 0,
        "rock-paper-scissors": 0
    },
    messages: []
};

/* =========================
   SERIALIZED DB PERSISTENCE
========================= */

let dbWriteQueue = Promise.resolve();

async function ensureDbFile() {
    await fsp.mkdir(DATA_DIR, { recursive: true });
    if (!fs.existsSync(DB_PATH)) {
        await fsp.writeFile(DB_PATH, JSON.stringify(DEFAULT_DB, null, 2), "utf8");
    }
}

async function readDb() {
    await ensureDbFile();
    try {
        const raw = await fsp.readFile(DB_PATH, "utf8");
        const parsed = JSON.parse(raw);
        return {
            visits: Number(parsed.visits) || 0,
            projectLikes: { ...DEFAULT_DB.projectLikes, ...(parsed.projectLikes || {}) },
            messages: Array.isArray(parsed.messages) ? parsed.messages : []
        };
    } catch {
        return structuredClone(DEFAULT_DB);
    }
}

function mutateDb(mutator) {
    const task = dbWriteQueue.then(async () => {
        const db = await readDb();
        const result = await mutator(db);
        const tempPath = `${DB_PATH}.tmp`;
        await fsp.writeFile(tempPath, JSON.stringify(db, null, 2), "utf8");
        await fsp.rename(tempPath, DB_PATH);
        return result;
    });
    dbWriteQueue = task.catch(() => {});
    return task;
}

/* =========================
   RATE LIMITER & HELPERS
========================= */

const rateBuckets = new Map();
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 8;

function isRateLimited(ip) {
    const now = Date.now();
    const bucket = rateBuckets.get(ip) || [];
    const recent = bucket.filter((ts) => now - ts < RATE_WINDOW_MS);
    if (recent.length >= RATE_MAX_REQUESTS) {
        rateBuckets.set(ip, recent);
        return true;
    }
    recent.push(now);
    rateBuckets.set(ip, recent);
    return false;
}

function sendJson(res, statusCode, data) {
    const body = JSON.stringify(data);
    res.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": Buffer.byteLength(body),
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, x-admin-key"
    });
    res.end(body);
}

function readJsonBody(req, maxBytes = 65536) {
    return new Promise((resolve, reject) => {
        let size = 0;
        const chunks = [];

        req.on("data", (chunk) => {
            size += chunk.length;
            if (size > maxBytes) {
                reject(Object.assign(new Error("Payload too large"), { statusCode: 413 }));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });

        req.on("end", () => {
            try {
                const raw = Buffer.concat(chunks).toString("utf8").trim();
                resolve(raw ? JSON.parse(raw) : {});
            } catch {
                reject(Object.assign(new Error("Invalid JSON body"), { statusCode: 400 }));
            }
        });

        req.on("error", reject);
    });
}

function sanitizeText(value, maxLength) {
    return String(value ?? "")
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
        .trim()
        .slice(0, maxLength);
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function isAdminAuthorized(req) {
    const provided = String(req.headers["x-admin-key"] || "");
    const a = Buffer.from(provided);
    const b = Buffer.from(ADMIN_KEY);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
}

function getClientIp(req) {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
        return forwarded.split(",")[0].trim();
    }
    return req.socket?.remoteAddress || "unknown";
}

/* =========================
   API ROUTE HANDLERS
========================= */

async function handleApi(req, res, pathname) {
    if (req.method === "OPTIONS") {
        res.writeHead(204, {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, x-admin-key"
        });
        res.end();
        return;
    }

    if (req.method === "GET" && pathname === "/api/health") {
        return sendJson(res, 200, {
            ok: true,
            service: "advanced-portfolio-api",
            uptimeSeconds: Math.round(process.uptime()),
            timestamp: new Date().toISOString()
        });
    }

    if (req.method === "GET" && pathname === "/api/portfolio") {
        const db = await readDb();
        return sendJson(res, 200, {
            ok: true,
            visits: db.visits,
            projectLikes: db.projectLikes,
            totalMessages: db.messages.length
        });
    }

    if (req.method === "POST" && pathname === "/api/visit") {
        const visits = await mutateDb((db) => {
            db.visits += 1;
            return db.visits;
        });
        return sendJson(res, 200, { ok: true, visits });
    }

    const likeMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/like$/);
    if (req.method === "POST" && likeMatch) {
        const projectId = likeMatch[1];
        const result = await mutateDb((db) => {
            if (!(projectId in db.projectLikes)) {
                return null;
            }
            db.projectLikes[projectId] += 1;
            return db.projectLikes[projectId];
        });

        if (result === null) {
            return sendJson(res, 404, { ok: false, error: "Unknown project ID." });
        }
        return sendJson(res, 200, { ok: true, projectId, likes: result });
    }

    if (req.method === "POST" && pathname === "/api/contact") {
        const ip = getClientIp(req);
        if (isRateLimited(ip)) {
            return sendJson(res, 429, {
                ok: false,
                error: "Too many messages sent recently. Please wait a few minutes and try again."
            });
        }

        let body;
        try {
            body = await readJsonBody(req);
        } catch (err) {
            return sendJson(res, err.statusCode || 400, {
                ok: false,
                error: err.message
            });
        }

        // Honeypot check (bots often fill hidden fields)
        if (sanitizeText(body.website, 100)) {
            return sendJson(res, 200, {
                ok: true,
                id: "MSG-ACCEPTED",
                message: "Thank you for your message."
            });
        }

        const name = sanitizeText(body.name || body["user-name"], 100);
        const email = sanitizeText(body.email || body["user-email"], 160);
        const message = sanitizeText(body.message || body["user-message"], 2500);

        if (name.length < 2) {
            return sendJson(res, 400, {
                ok: false,
                error: "Please enter your name (at least 2 characters)."
            });
        }

        if (!isValidEmail(email)) {
            return sendJson(res, 400, {
                ok: false,
                error: "Please provide a valid email address."
            });
        }

        if (message.length < 10) {
            return sendJson(res, 400, {
                ok: false,
                error: "Please write a message of at least 10 characters."
            });
        }

        const entry = {
            id: `MSG-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
            name,
            email,
            message,
            status: "unread",
            createdAt: new Date().toISOString(),
            emailDelivery: { delivered: false, method: "pending", recipient: OWNER_EMAIL }
        };

        await mutateDb((db) => {
            db.messages.unshift(entry);
            return entry;
        });

        const emailDelivery = await deliverInquiryEmail({
            entry,
            config: getMailConfig()
        });

        await mutateDb((db) => {
            const saved = db.messages.find((m) => m.id === entry.id);
            if (saved) saved.emailDelivery = emailDelivery;
        });

        return sendJson(res, 201, {
            ok: true,
            id: entry.id,
            createdAt: entry.createdAt,
            emailDelivered: emailDelivery.delivered,
            deliveryMethod: emailDelivery.method,
            recipient: emailDelivery.recipient,
            message: emailDelivery.delivered
                ? `Message sent directly to ${emailDelivery.recipient}.`
                : "Message saved to inbox."
        });
    }

    /* Admin Inbox Routes */
    if (pathname === "/api/messages" && req.method === "GET") {
        if (!isAdminAuthorized(req)) {
            return sendJson(res, 401, { ok: false, error: "Unauthorized. Invalid admin passcode." });
        }
        const db = await readDb();
        return sendJson(res, 200, {
            ok: true,
            visits: db.visits,
            projectLikes: db.projectLikes,
            messages: db.messages
        });
    }

    const msgMatch = pathname.match(/^\/api\/messages\/(MSG-[A-F0-9]+)$/);
    if (msgMatch && (req.method === "PATCH" || req.method === "DELETE")) {
        if (!isAdminAuthorized(req)) {
            return sendJson(res, 401, { ok: false, error: "Unauthorized." });
        }

        const msgId = msgMatch[1];

        if (req.method === "DELETE") {
            const deleted = await mutateDb((db) => {
                const before = db.messages.length;
                db.messages = db.messages.filter((m) => m.id !== msgId);
                return db.messages.length < before;
            });
            if (!deleted) {
                return sendJson(res, 404, { ok: false, error: "Message not found." });
            }
            return sendJson(res, 200, { ok: true, id: msgId });
        }

        let body = {};
        try {
            body = await readJsonBody(req);
        } catch (err) {
            return sendJson(res, err.statusCode || 400, { ok: false, error: err.message });
        }

        const allowedStatuses = new Set(["unread", "read", "replied"]);
        const nextStatus = sanitizeText(body.status, 20);
        if (!allowedStatuses.has(nextStatus)) {
            return sendJson(res, 400, { ok: false, error: "Invalid status value." });
        }

        const updated = await mutateDb((db) => {
            const target = db.messages.find((m) => m.id === msgId);
            if (!target) return null;
            target.status = nextStatus;
            target.updatedAt = new Date().toISOString();
            return target;
        });

        if (!updated) {
            return sendJson(res, 404, { ok: false, error: "Message not found." });
        }
        return sendJson(res, 200, { ok: true, message: updated });
    }

    return sendJson(res, 404, { ok: false, error: "API route not found." });
}

/* =========================
   STATIC FILE SERVER
========================= */

async function handleStatic(req, res, pathname) {
    if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Method Not Allowed");
        return;
    }

    let requestPath = pathname;
    if (requestPath === "/") requestPath = "/index.html";
    else if (requestPath === "/admin") requestPath = "/admin.html";
    else if (requestPath === "/resume") requestPath = "/resume.html";

    const lowerPath = requestPath.toLowerCase();
    if (BLOCKED_STATIC_PREFIXES.some((prefix) => lowerPath === prefix || lowerPath.startsWith(prefix))) {
        res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Forbidden");
        return;
    }

    const decodedPath = decodeURIComponent(requestPath);
    const resolvedPath = path.resolve(ROOT_DIR, `.${decodedPath}`);

    if (!resolvedPath.startsWith(ROOT_DIR + path.sep) && resolvedPath !== ROOT_DIR) {
        res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Forbidden");
        return;
    }

    try {
        const stat = await fsp.stat(resolvedPath);
        if (!stat.isFile()) {
            res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
            res.end("Not Found");
            return;
        }

        const ext = path.extname(resolvedPath).toLowerCase();
        const contentType = MIME_TYPES[ext] || "application/octet-stream";

        res.writeHead(200, {
            "Content-Type": contentType,
            "Content-Length": stat.size,
            "X-Content-Type-Options": "nosniff"
        });

        if (req.method === "HEAD") {
            res.end();
            return;
        }

        fs.createReadStream(resolvedPath).pipe(res);
    } catch {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not Found");
    }
}


/* =========================
   SERVER BOOTSTRAP
========================= */

async function requestHandler(req, res) {
    try {
        const parsedUrl = new URL(
            req.url || "/",
            `http://${req.headers.host || "localhost"}`
        );

        const pathname = parsedUrl.pathname;

        if (pathname.startsWith("/api/")) {
            await handleApi(req, res, pathname);
        } else {
            await handleStatic(req, res, pathname);
        }
    } catch (err) {
        console.error("Unhandled request error:", err);

        if (!res.headersSent) {
            sendJson(res, 500, {
                ok: false,
                error: "Internal server error."
            });
        }
    }
}

// Local development server
if (require.main === module) {
    ensureDbFile().then(() => {
        const server = http.createServer(requestHandler);

        server.listen(PORT, () => {
            console.log(
                `Portfolio server running at http://localhost:${PORT}`
            );
            console.log(
                `Admin Inbox available at http://localhost:${PORT}/admin`
            );
        });
    });
}

// Export the request handler for Vercel
module.exports = requestHandler;
