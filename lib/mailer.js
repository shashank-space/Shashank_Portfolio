const net = require("node:net");
const tls = require("node:tls");

function stripHeaderBreaks(value) {
    return String(value ?? "").replace(/[\r\n]+/g, " ").trim();
}

function dotStuffBody(text) {
    return String(text ?? "")
        .replace(/\r?\n/g, "\r\n")
        .replace(/^\./gm, "..");
}

function createSmtpReader(socket) {
    let buffer = "";
    let waiting = null;

    function tryResolve() {
        if (!waiting) return;
        const lines = buffer.split("\r\n");
        // Keep incomplete trailing chunk in buffer
        const incomplete = lines.pop();
        let consumed = "";

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            consumed += line + "\r\n";
            // SMTP multi-line replies have '-' after 3-digit code; final line has space
            if (/^\d{3} /.test(line)) {
                const { resolve } = waiting;
                waiting = null;
                buffer = lines.slice(i + 1).join("\r\n") + (incomplete ? incomplete : "");
                resolve({ code: Number(line.slice(0, 3)), response: consumed.trim() });
                return;
            }
        }
    }

    socket.on("data", (chunk) => {
        buffer += chunk.toString("utf8");
        tryResolve();
    });

    socket.on("error", (err) => {
        if (waiting) {
            const { reject } = waiting;
            waiting = null;
            reject(err);
        }
    });

    socket.on("close", () => {
        if (waiting) {
            const { reject } = waiting;
            waiting = null;
            reject(new Error("SMTP connection closed unexpectedly"));
        }
    });

    return {
        readReply() {
            return new Promise((resolve, reject) => {
                waiting = { resolve, reject };
                tryResolve();
            });
        }
    };
}

async function sendSmtpCommand(socket, reader, command, expectedCodes) {
    if (command !== null) {
        socket.write(`${command}\r\n`);
    }
    const reply = await reader.readReply();
    if (!expectedCodes.includes(reply.code)) {
        throw new Error(`SMTP error (${reply.code}): ${reply.response}`);
    }
    return reply;
}

/**
 * Sends an email directly via SMTP (supports implicit TLS on port 465 and STARTTLS on 587/25).
 */
async function sendViaSmtp({ host, port, user, pass, to, from, replyTo, subject, text, rejectUnauthorized = true }) {
    const useImplicitTls = Number(port) === 465;

    let socket = useImplicitTls
        ? tls.connect({ host, port: Number(port), servername: host, rejectUnauthorized })
        : net.connect({ host, port: Number(port) });

    socket.setTimeout(15000, () => {
        socket.destroy(new Error("SMTP connection timed out"));
    });

    await new Promise((resolve, reject) => {
        socket.once(useImplicitTls ? "secureConnect" : "connect", resolve);
        socket.once("error", reject);
    });

    let reader = createSmtpReader(socket);

    try {
        await sendSmtpCommand(socket, reader, null, [220]);
        await sendSmtpCommand(socket, reader, "EHLO portfolio.local", [250]);

        if (!useImplicitTls && Number(port) === 587) {
            await sendSmtpCommand(socket, reader, "STARTTLS", [220]);
            socket = tls.connect({ socket, servername: host, rejectUnauthorized });
            await new Promise((resolve, reject) => {
                socket.once("secureConnect", resolve);
                socket.once("error", reject);
            });
            reader = createSmtpReader(socket);
            await sendSmtpCommand(socket, reader, "EHLO portfolio.local", [250]);
        }

        if (user && pass) {
            await sendSmtpCommand(socket, reader, "AUTH LOGIN", [334]);
            await sendSmtpCommand(socket, reader, Buffer.from(user, "utf8").toString("base64"), [334]);
            await sendSmtpCommand(socket, reader, Buffer.from(pass, "utf8").toString("base64"), [235]);
        }

        const safeFrom = stripHeaderBreaks(from || user);
        const safeTo = stripHeaderBreaks(to);
        const safeReplyTo = stripHeaderBreaks(replyTo);
        const safeSubject = stripHeaderBreaks(subject);

        await sendSmtpCommand(socket, reader, `MAIL FROM:<${safeFrom}>`, [250]);
        await sendSmtpCommand(socket, reader, `RCPT TO:<${safeTo}>`, [250, 251]);
        await sendSmtpCommand(socket, reader, "DATA", [354]);

        const headers = [
            `From: "Portfolio Contact" <${safeFrom}>`,
            `To: <${safeTo}>`,
            safeReplyTo ? `Reply-To: <${safeReplyTo}>` : null,
            `Subject: ${safeSubject}`,
            `Date: ${new Date().toUTCString()}`,
            "MIME-Version: 1.0",
            "Content-Type: text/plain; charset=utf-8"
        ]
            .filter(Boolean)
            .join("\r\n");

        const payload = `${headers}\r\n\r\n${dotStuffBody(text)}\r\n.`;
        await sendSmtpCommand(socket, reader, payload, [250]);
        await sendSmtpCommand(socket, reader, "QUIT", [221]).catch(() => {});
    } finally {
        socket.end();
    }
}

async function sendViaResend({ apiKey, from, to, replyTo, subject, text }) {
    const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            from: from || "Portfolio <onboarding@resend.dev>",
            to: [to],
            reply_to: replyTo,
            subject,
            text
        })
    });

    if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`Resend HTTP ${res.status}: ${body}`);
    }
}

async function sendViaFormspree({ endpoint, name, email, message, ownerEmail }) {
    const res = await fetch(endpoint, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
        },
        body: JSON.stringify({
            name,
            email,
            _replyto: email,
            _subject: `New Portfolio Inquiry from ${name}`,
            _to: ownerEmail,
            message
        })
    });

    if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`Formspree HTTP ${res.status}: ${body}`);
    }
}

/**
 * Attempts direct email delivery to the portfolio owner's email address.
 * Priority: Direct SMTP -> Resend API -> Formspree relay.
 */
async function deliverInquiryEmail({ entry, config }) {
    const ownerEmail = config.ownerEmail;
    const subject = `[Portfolio Inquiry ${entry.id}] from ${stripHeaderBreaks(entry.name)}`;
    const text = [
        `You received a new portfolio inquiry (${entry.id}).`,
        "",
        `Name:  ${entry.name}`,
        `Email: ${entry.email}`,
        `Time:  ${entry.createdAt}`,
        "",
        "Message:",
        "----------------------------------------",
        entry.message,
        "----------------------------------------"
    ].join("\n");

    if (config.smtpPass) {
        try {
            await sendViaSmtp({
                host: config.smtpHost,
                port: config.smtpPort,
                user: config.smtpUser || ownerEmail,
                pass: config.smtpPass,
                from: config.smtpFrom || config.smtpUser || ownerEmail,
                to: ownerEmail,
                replyTo: entry.email,
                subject,
                text,
                rejectUnauthorized: config.smtpRejectUnauthorized !== false
            });
            return { delivered: true, method: "smtp", recipient: ownerEmail };
        } catch (err) {
            return { delivered: false, method: "smtp", recipient: ownerEmail, error: err.message };
        }
    }

    if (config.resendApiKey) {
        try {
            await sendViaResend({
                apiKey: config.resendApiKey,
                from: config.resendFrom,
                to: ownerEmail,
                replyTo: entry.email,
                subject,
                text
            });
            return { delivered: true, method: "resend", recipient: ownerEmail };
        } catch (err) {
            return { delivered: false, method: "resend", recipient: ownerEmail, error: err.message };
        }
    }

    if (config.formspreeEndpoint) {
        try {
            await sendViaFormspree({
                endpoint: config.formspreeEndpoint,
                name: entry.name,
                email: entry.email,
                message: entry.message,
                ownerEmail
            });
            return { delivered: true, method: "formspree", recipient: ownerEmail };
        } catch (err) {
            return { delivered: false, method: "formspree", recipient: ownerEmail, error: err.message };
        }
    }

    return {
        delivered: false,
        method: "none",
        recipient: ownerEmail,
        error: "No SMTP_PASS, RESEND_API_KEY, or FORMSPREE_ENDPOINT configured."
    };
}

module.exports = {
    sendViaSmtp,
    deliverInquiryEmail
};
