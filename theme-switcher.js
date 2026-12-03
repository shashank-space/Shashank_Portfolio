/* =========================
   THEME SWITCHER
========================= */

const rootElement = document.documentElement;
const darkModeButton = document.getElementById("dark-mode-button");
const themeColorMeta = document.querySelector('meta[name="theme-color"]');

function applyTheme(theme) {
    const isDark = theme === "dark";

    rootElement.classList.toggle("dark-mode", isDark);
    document.body.classList.toggle("dark-mode", isDark);

    if (darkModeButton) {
        const iconSpan = darkModeButton.querySelector(".theme-toggle__icon");
        const labelSpan = darkModeButton.querySelector(".theme-toggle__label");

        if (iconSpan && labelSpan) {
            iconSpan.textContent = isDark ? "☀️" : "🌙";
            labelSpan.textContent = isDark ? "Light" : "Dark";
        }
        darkModeButton.setAttribute("aria-pressed", String(isDark));
    }

    if (themeColorMeta) {
        themeColorMeta.setAttribute("content", isDark ? "#09090b" : "#f8fafc");
    }

    window.dispatchEvent(new CustomEvent("themechange", { detail: { theme } }));
}

function getInitialTheme() {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "dark" || savedTheme === "light") {
        return savedTheme;
    }
    const prefersDark =
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches;
    return prefersDark ? "dark" : "light";
}

applyTheme(getInitialTheme());

if (darkModeButton) {
    darkModeButton.addEventListener("click", () => {
        const nextTheme = rootElement.classList.contains("dark-mode")
            ? "light"
            : "dark";
        localStorage.setItem("theme", nextTheme);
        applyTheme(nextTheme);
    });
}

/* =========================
   MOBILE NAVIGATION DRAWER
========================= */

const mobileMenuButton = document.getElementById("mobile-menu-button");
const primaryNav = document.getElementById("primary-navigation");
const navLinks = document.querySelectorAll(".navigation-item a");

function closeMobileMenu() {
    if (!mobileMenuButton || !primaryNav) return;
    primaryNav.classList.remove("is-open");
    mobileMenuButton.setAttribute("aria-expanded", "false");
}

if (mobileMenuButton && primaryNav) {
    mobileMenuButton.addEventListener("click", () => {
        const isOpen = primaryNav.classList.toggle("is-open");
        mobileMenuButton.setAttribute("aria-expanded", String(isOpen));
    });
}

navLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
        const targetId = link.getAttribute("href");
        if (targetId && targetId.startsWith("#")) {
            const targetSection = document.querySelector(targetId);
            if (targetSection) {
                event.preventDefault();
                targetSection.scrollIntoView({ behavior: "smooth" });
            }
        }
        closeMobileMenu();
    });
});

/* =========================
   DYNAMIC HERO GREETING
========================= */

function updateGreeting() {
    const greetingElement = document.getElementById("dynamic-greeting");
    if (!greetingElement) return;

    const currentHour = new Date().getHours();
    if (currentHour < 12) {
        greetingElement.textContent = "Good Morning ☀️";
    } else if (currentHour < 18) {
        greetingElement.textContent = "Good Afternoon 🌤️";
    } else {
        greetingElement.textContent = "Good Evening 🌙";
    }
}

updateGreeting();

/* =========================
   SCROLL REVEAL ANIMATION
========================= */

const revealSections = document.querySelectorAll(".reveal-section");

function revealVisibleSections() {
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    revealSections.forEach((section) => {
        if (section.classList.contains("is-visible")) return;
        const rect = section.getBoundingClientRect();
        if (rect.top < viewportHeight - 20 && rect.bottom > 0) {
            section.classList.add("is-visible");
        }
    });
}

if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
        (entries, obs) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("is-visible");
                    obs.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.01, rootMargin: "0px 0px -30px 0px" }
    );

    revealSections.forEach((section) => {
        if (!section.classList.contains("hero-section")) {
            revealObserver.observe(section);
        }
    });
} else {
    revealSections.forEach((section) => section.classList.add("is-visible"));
}

revealVisibleSections();

/* =========================
   SCROLL PROGRESS, ACTIVE NAV & BACK TO TOP
========================= */

const scrollProgress = document.getElementById("scroll-progress");
const backToTopButton = document.getElementById("back-to-top");
const trackedSections = document.querySelectorAll("main section[id]");
let isScrollTicking = false;

function handleScroll() {
    const scrollY = window.scrollY;
    const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;

    if (scrollProgress && docHeight > 0) {
        const progress = Math.min(100, (scrollY / docHeight) * 100);
        scrollProgress.style.width = `${progress}%`;
    }

    if (backToTopButton) {
        backToTopButton.classList.toggle("is-visible", scrollY > 420);
    }

    let activeId = "";
    trackedSections.forEach((section) => {
        if (scrollY >= section.offsetTop - 180) {
            activeId = section.getAttribute("id") || "";
        }
    });

    navLinks.forEach((link) => {
        const isMatch = link.getAttribute("href") === `#${activeId}`;
        link.classList.toggle("active", isMatch);
    });

    revealVisibleSections();

    isScrollTicking = false;
}

window.addEventListener(
    "scroll",
    () => {
        if (!isScrollTicking) {
            window.requestAnimationFrame(handleScroll);
            isScrollTicking = true;
        }
    },
    { passive: true }
);

handleScroll();

if (backToTopButton) {
    backToTopButton.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    });
}

/* =========================
   PROJECT CATEGORY FILTERS
========================= */

const filterButtons = document.querySelectorAll(".filter-btn");
const projectCards = document.querySelectorAll(".project-card");

filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
        const filter = button.getAttribute("data-filter");

        filterButtons.forEach((btn) => btn.classList.remove("is-active"));
        button.classList.add("is-active");

        projectCards.forEach((card) => {
            const categories = (card.getAttribute("data-category") || "").split(/\s+/);
            const shouldShow = filter === "all" || categories.includes(filter);
            card.classList.toggle("is-hidden", !shouldShow);
        });

        window.dispatchEvent(new CustomEvent("projectsfiltered", { detail: { filter } }));
    });
});

/* =========================
   CURSOR SPOTLIGHT EFFECT
========================= */

const prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const hasFinePointer =
    window.matchMedia && window.matchMedia("(pointer: fine)").matches;

if (!prefersReducedMotion && hasFinePointer) {
    document.querySelectorAll(".spotlight-card").forEach((card) => {
        card.addEventListener("pointermove", (event) => {
            const rect = card.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;
            card.style.setProperty("--mouse-x", `${x}px`);
            card.style.setProperty("--mouse-y", `${y}px`);
        });
    });
}

/* =========================
   INTERACTIVE LIGHTBOX MODAL
========================= */

const lightboxModal = document.getElementById("lightbox-modal");
const lightboxImg = document.getElementById("lightbox-img");
const lightboxTitle = document.getElementById("lightbox-title");
const lightboxDesc = document.getElementById("lightbox-desc");
const lightboxClose = document.getElementById("lightbox-close");
const lightboxPrev = document.getElementById("lightbox-prev");
const lightboxNext = document.getElementById("lightbox-next");

const galleryTriggers = Array.from(
    document.querySelectorAll(".gallery-item[data-lightbox-src]")
);
const allLightboxTriggers = document.querySelectorAll("[data-lightbox-src]");

let activeGalleryIndex = 0;
let lastFocusedElement = null;

function renderLightboxItem(src, title, desc) {
    if (!lightboxImg || !lightboxTitle || !lightboxDesc) return;
    lightboxImg.src = src;
    lightboxImg.alt = title;
    lightboxTitle.textContent = title;
    lightboxDesc.textContent = desc;
}

function openLightbox(trigger) {
    if (!lightboxModal) return;
    lastFocusedElement = document.activeElement;

    const src = trigger.getAttribute("data-lightbox-src") || "";
    const title = trigger.getAttribute("data-lightbox-title") || "";
    const desc = trigger.getAttribute("data-lightbox-desc") || "";

    const matchedIndex = galleryTriggers.findIndex(
        (item) => item.getAttribute("data-lightbox-src") === src
    );
    activeGalleryIndex = matchedIndex >= 0 ? matchedIndex : 0;

    renderLightboxItem(src, title, desc);
    lightboxModal.hidden = false;
    document.body.style.overflow = "hidden";

    if (lightboxClose) {
        lightboxClose.focus();
    }
}

function closeLightbox() {
    if (!lightboxModal || lightboxModal.hidden) return;
    lightboxModal.hidden = true;
    document.body.style.overflow = "";
    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
        lastFocusedElement.focus();
    }
}

function stepLightbox(direction) {
    if (galleryTriggers.length === 0) return;
    activeGalleryIndex =
        (activeGalleryIndex + direction + galleryTriggers.length) %
        galleryTriggers.length;
    const item = galleryTriggers[activeGalleryIndex];
    renderLightboxItem(
        item.getAttribute("data-lightbox-src") || "",
        item.getAttribute("data-lightbox-title") || "",
        item.getAttribute("data-lightbox-desc") || ""
    );
}

allLightboxTriggers.forEach((trigger) => {
    trigger.addEventListener("click", () => openLightbox(trigger));
});

if (lightboxClose) {
    lightboxClose.addEventListener("click", closeLightbox);
}

if (lightboxPrev) {
    lightboxPrev.addEventListener("click", () => stepLightbox(-1));
}

if (lightboxNext) {
    lightboxNext.addEventListener("click", () => stepLightbox(1));
}

document.querySelectorAll("[data-lightbox-close]").forEach((el) => {
    el.addEventListener("click", closeLightbox);
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeMobileMenu();
        closeLightbox();
    } else if (lightboxModal && !lightboxModal.hidden) {
        if (event.key === "ArrowLeft") stepLightbox(-1);
        if (event.key === "ArrowRight") stepLightbox(1);
    }
});

/* =========================
   COPY EMAIL BUTTON
========================= */

const copyEmailButton = document.getElementById("copy-email-btn");

if (copyEmailButton) {
    copyEmailButton.addEventListener("click", async () => {
        const email = "shashankshekharprakash01@gmail.com";
        try {
            await navigator.clipboard.writeText(email);
            copyEmailButton.textContent = "Copied ✓";
            setTimeout(() => {
                copyEmailButton.textContent = "Copy";
            }, 2000);
        } catch {
            copyEmailButton.textContent = "Failed";
        }
    });
}

/* =========================
   LIVE PORTFOLIO BACKEND SYNC
========================= */

const isHttpOrigin =
    window.location.protocol === "http:" || window.location.protocol === "https:";
const LOCAL_API_FALLBACK = "http://localhost:3000";

const liveVisitsCount = document.getElementById("live-visits-count");
const likeButtons = document.querySelectorAll(".project-like-btn[data-like-id]");

let resolvedApiBase = null;
let apiDetectionPromise = null;

async function probeApiBase(baseUrl) {
    try {
        const res = await fetch(`${baseUrl}/api/health`, {
            headers: { Accept: "application/json" }
        });
        if (!res.ok) return false;
        const data = await res.json().catch(() => null);
        return Boolean(data && data.ok && data.service === "advanced-portfolio-api");
    } catch {
        return false;
    }
}

async function detectApiBase() {
    if (resolvedApiBase !== null) return resolvedApiBase;
    if (apiDetectionPromise) return apiDetectionPromise;

    apiDetectionPromise = (async () => {
        if (isHttpOrigin && (await probeApiBase(""))) {
            resolvedApiBase = "";
            return resolvedApiBase;
        }
        if (await probeApiBase(LOCAL_API_FALLBACK)) {
            resolvedApiBase = LOCAL_API_FALLBACK;
            return resolvedApiBase;
        }
        return null;
    })();

    return apiDetectionPromise;
}

function updateLikeBadges(projectLikes) {
    if (!projectLikes) return;
    likeButtons.forEach((btn) => {
        const id = btn.getAttribute("data-like-id");
        const countEl = btn.querySelector(".like-count");
        if (id && countEl && id in projectLikes) {
            countEl.textContent = String(projectLikes[id]);
        }
        if (id && localStorage.getItem(`liked_${id}`) === "true") {
            btn.classList.add("is-liked");
        }
    });
}

async function initPortfolioBackend() {
    const apiBase = await detectApiBase();
    if (apiBase === null) return;

    try {
        const alreadyVisited = sessionStorage.getItem("portfolio_visited");
        if (!alreadyVisited) {
            const visitRes = await fetch(`${apiBase}/api/visit`, { method: "POST" });
            if (visitRes.ok) {
                sessionStorage.setItem("portfolio_visited", "true");
            }
        }

        const res = await fetch(`${apiBase}/api/portfolio`);
        if (!res.ok) return;
        const data = await res.json();

        if (liveVisitsCount && typeof data.visits === "number") {
            liveVisitsCount.textContent = String(data.visits);
        }
        updateLikeBadges(data.projectLikes);
    } catch {
        // Static-only fallback: keep default UI gracefully
    }
}

initPortfolioBackend();

likeButtons.forEach((btn) => {
    btn.addEventListener("click", async () => {
        const projectId = btn.getAttribute("data-like-id");
        if (!projectId) return;

        const countEl = btn.querySelector(".like-count");
        const currentCount = Number(countEl?.textContent || 0);
        const apiBase = await detectApiBase();

        if (apiBase === null) {
            if (countEl) countEl.textContent = String(currentCount + 1);
            btn.classList.add("is-liked");
            return;
        }

        btn.disabled = true;
        try {
            const res = await fetch(`${apiBase}/api/projects/${encodeURIComponent(projectId)}/like`, {
                method: "POST"
            });
            const data = await res.json();
            if (res.ok && data.ok && countEl) {
                countEl.textContent = String(data.likes);
                btn.classList.add("is-liked");
                localStorage.setItem(`liked_${projectId}`, "true");
            }
        } catch {
            // Ignore network error silently
        } finally {
            btn.disabled = false;
        }
    });
});

/* =========================
   ASYNC CONTACT FORM
========================= */

const contactForm = document.getElementById("contact-form");
const submitButton = document.getElementById("submit-button");
const formStatus = document.getElementById("form-status");

async function submitToFormspree(fallbackUrl, payload) {
    return fetch(fallbackUrl, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
        },
        body: JSON.stringify({
            name: payload.name,
            email: payload.email,
            _replyto: payload.email,
            _subject: `Portfolio Inquiry from ${payload.name}`,
            message: payload.message
        })
    });
}

function renderMailtoFallback(statusEl, payload, prefixText) {
    statusEl.textContent = "";
    statusEl.appendChild(document.createTextNode(`${prefixText} `));

    const subject = encodeURIComponent(`Portfolio Inquiry from ${payload.name}`);
    const body = encodeURIComponent(
        `Name: ${payload.name}\nEmail: ${payload.email}\n\n${payload.message}`
    );
    const link = document.createElement("a");
    link.href = `mailto:shashankshekharprakash01@gmail.com?subject=${subject}&body=${body}`;
    link.textContent = "Open in your Email App →";
    link.style.color = "var(--accent-color)";
    link.style.fontWeight = "600";
    statusEl.appendChild(link);
}

if (contactForm && submitButton && formStatus) {
    contactForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const nameInput = document.getElementById("user-name");
        const emailInput = document.getElementById("user-email");
        const messageInput = document.getElementById("user-message");
        const honeypotInput = document.getElementById("website-honeypot");

        const payload = {
            name: (nameInput?.value || "").trim(),
            email: (emailInput?.value || "").trim(),
            message: (messageInput?.value || "").trim(),
            website: honeypotInput?.value || ""
        };

        if (payload.name.length < 2) {
            formStatus.className = "form-status is-error";
            formStatus.textContent = "Please enter your name (at least 2 characters).";
            return;
        }

        if (payload.message.length < 10) {
            formStatus.className = "form-status is-error";
            formStatus.textContent = "Please write a message of at least 10 characters.";
            return;
        }

        const submitText = submitButton.querySelector(".submit-button__text");
        submitButton.disabled = true;
        if (submitText) submitText.textContent = "Sending...";
        formStatus.className = "form-status";
        formStatus.textContent = "";

        try {
            const apiBase = await detectApiBase();
            const fallbackUrl =
                contactForm.getAttribute("data-fallback-action") ||
                "https://formspree.io/f/mzdwynbp";

            let response;
            if (apiBase !== null) {
                response = await fetch(`${apiBase}/api/contact`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Accept: "application/json"
                    },
                    body: JSON.stringify(payload)
                });
                if (response.status === 404 || response.status === 405) {
                    response = await submitToFormspree(fallbackUrl, payload);
                }
            } else {
                response = await submitToFormspree(fallbackUrl, payload);
            }

            const result = await response.json().catch(() => ({}));

            if (response.ok) {
                contactForm.reset();
                formStatus.classList.add("is-success");
                if (result.id && result.emailDelivered) {
                    formStatus.textContent =
                        `Email sent directly to Shashank (${result.id})! I'll reply soon.`;
                } else if (result.id) {
                    formStatus.textContent =
                        `Message saved (${result.id})! Thank you for reaching out.`;
                } else {
                    formStatus.textContent =
                        "Message sent! Thank you for reaching out — I'll get back to you soon.";
                }
            } else {
                const errMsg =
                    result.error ||
                    (Array.isArray(result.errors) && result.errors[0]?.message) ||
                    `Request failed (${response.status}).`;
                formStatus.classList.add("is-error");
                renderMailtoFallback(formStatus, payload, errMsg);
            }
        } catch {
            formStatus.classList.add("is-error");
            renderMailtoFallback(
                formStatus,
                payload,
                "Could not reach the mail server."
            );
        } finally {
            submitButton.disabled = false;
            if (submitText) submitText.textContent = "Send Message";
        }
    });
}
