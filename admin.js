const SESSION_STORAGE_KEY = "portfolio_admin_key";

const loginSection = document.getElementById("login-section");
const dashboardSection = document.getElementById("dashboard-section");
const loginForm = document.getElementById("admin-login-form");
const keyInput = document.getElementById("admin-key-input");
const loginError = document.getElementById("login-error");
const signOutBtn = document.getElementById("sign-out-btn");
const refreshBtn = document.getElementById("refresh-btn");
const messagesList = document.getElementById("messages-list");
const filterButtons = document.querySelectorAll("[data-status-filter]");

const kpiVisits = document.getElementById("kpi-visits");
const kpiLikes = document.getElementById("kpi-likes");
const kpiUnread = document.getElementById("kpi-unread");
const kpiTotal = document.getElementById("kpi-total");

let currentFilter = "all";
let cachedMessages = [];

function getStoredKey() {
    return sessionStorage.getItem(SESSION_STORAGE_KEY) || "";
}

function setLoggedInState(isLoggedIn) {
    loginSection.hidden = isLoggedIn;
    dashboardSection.hidden = !isLoggedIn;
    signOutBtn.hidden = !isLoggedIn;
}

function createActionButton(label, extraClass, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `action-chip ${extraClass || ""}`.trim();
    btn.textContent = label;
    btn.addEventListener("click", onClick);
    return btn;
}

function renderMessages() {
    messagesList.textContent = "";
    const filtered = cachedMessages.filter((msg) =>
        currentFilter === "all" ? true : msg.status === currentFilter
    );

    if (filtered.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-state";
        empty.textContent = "No messages in this view yet.";
        messagesList.appendChild(empty);
        return;
    }

    filtered.forEach((msg) => {
        const card = document.createElement("article");
        card.className = `message-card ${msg.status === "unread" ? "message-card--unread" : ""}`;

        const head = document.createElement("div");
        head.className = "message-card__head";

        const senderWrap = document.createElement("div");
        const sender = document.createElement("div");
        sender.className = "message-card__sender";
        sender.textContent = msg.name;

        const emailLink = document.createElement("a");
        emailLink.className = "message-card__email";
        emailLink.href = `mailto:${msg.email}`;
        emailLink.textContent = msg.email;

        senderWrap.appendChild(sender);
        senderWrap.appendChild(emailLink);

        const meta = document.createElement("div");
        meta.className = "message-card__meta";

        const idSpan = document.createElement("span");
        idSpan.textContent = msg.id;

        const dateSpan = document.createElement("span");
        dateSpan.textContent = new Date(msg.createdAt).toLocaleString();

        const badge = document.createElement("span");
        badge.className = `status-badge status-badge--${msg.status}`;
        badge.textContent = msg.status;

        const mailBadge = document.createElement("span");
        const delivered = msg.emailDelivery && msg.emailDelivery.delivered;
        mailBadge.className = `status-badge ${delivered ? "status-badge--replied" : "status-badge--read"}`;
        mailBadge.textContent = delivered
            ? `Email Sent (${msg.emailDelivery.method})`
            : "Saved Only";

        meta.appendChild(idSpan);
        meta.appendChild(dateSpan);
        meta.appendChild(badge);
        meta.appendChild(mailBadge);

        head.appendChild(senderWrap);
        head.appendChild(meta);

        const body = document.createElement("p");
        body.className = "message-card__body";
        body.textContent = msg.message;

        const actions = document.createElement("div");
        actions.className = "message-card__actions";

        if (msg.status !== "read") {
            actions.appendChild(
                createActionButton("Mark Read", "", () => updateStatus(msg.id, "read"))
            );
        }
        if (msg.status !== "replied") {
            actions.appendChild(
                createActionButton("Mark Replied", "", () => updateStatus(msg.id, "replied"))
            );
        }
        actions.appendChild(
            createActionButton("Delete", "action-chip--danger", () => deleteMessage(msg.id))
        );

        card.appendChild(head);
        card.appendChild(body);
        card.appendChild(actions);
        messagesList.appendChild(card);
    });
}

let resolvedApiBase = null;

async function getAdminApiBase() {
    if (resolvedApiBase !== null) return resolvedApiBase;
    for (const candidate of ["", "http://localhost:3000"]) {
        try {
            const res = await fetch(`${candidate}/api/health`);
            const data = await res.json().catch(() => null);
            if (res.ok && data && data.ok && data.service === "advanced-portfolio-api") {
                resolvedApiBase = candidate;
                return resolvedApiBase;
            }
        } catch {}
    }
    throw new Error("Backend server is not running. Start it with: npm start");
}

async function fetchDashboard(adminKey) {
    const apiBase = await getAdminApiBase();
    const res = await fetch(`${apiBase}/api/messages`, {
        headers: { "x-admin-key": adminKey }
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.ok) {
        throw new Error(data.error || "Authorization failed.");
    }

    const likesTotal = Object.values(data.projectLikes || {}).reduce(
        (sum, count) => sum + Number(count || 0),
        0
    );
    cachedMessages = data.messages || [];

    kpiVisits.textContent = String(data.visits || 0);
    kpiLikes.textContent = String(likesTotal);
    kpiUnread.textContent = String(
        cachedMessages.filter((m) => m.status === "unread").length
    );
    kpiTotal.textContent = String(cachedMessages.length);

    setLoggedInState(true);
    renderMessages();
}

async function updateStatus(id, status) {
    const apiBase = await getAdminApiBase();
    const res = await fetch(`${apiBase}/api/messages/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            "x-admin-key": getStoredKey()
        },
        body: JSON.stringify({ status })
    });
    if (res.ok) {
        await fetchDashboard(getStoredKey());
    }
}

async function deleteMessage(id) {
    const apiBase = await getAdminApiBase();
    const res = await fetch(`${apiBase}/api/messages/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { "x-admin-key": getStoredKey() }
    });
    if (res.ok) {
        await fetchDashboard(getStoredKey());
    }
}

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginError.textContent = "";
    const key = keyInput.value.trim();
    if (!key) return;

    try {
        await fetchDashboard(key);
        sessionStorage.setItem(SESSION_STORAGE_KEY, key);
        keyInput.value = "";
    } catch (err) {
        loginError.textContent = err.message;
    }
});

signOutBtn.addEventListener("click", () => {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    cachedMessages = [];
    setLoggedInState(false);
});

refreshBtn.addEventListener("click", () => {
    const key = getStoredKey();
    if (key) fetchDashboard(key).catch(() => setLoggedInState(false));
});

filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        currentFilter = btn.getAttribute("data-status-filter") || "all";
        filterButtons.forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        renderMessages();
    });
});

const existingKey = getStoredKey();
if (existingKey) {
    fetchDashboard(existingKey).catch(() => {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
        setLoggedInState(false);
    });
}
