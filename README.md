# Full-Stack Portfolio Website

A full-stack, responsive portfolio website built with **HTML5, CSS3 (Grid & Flexbox), JavaScript (ES6+), and a zero-dependency Node.js backend**.

---

## Features

### Frontend & Design
* Glassmorphic sticky navigation with collapsible mobile drawer & scroll progress bar
* Zero-flash Light & Dark mode with `localStorage` and `prefers-color-scheme` support
* Hero showcase with dynamic greeting, live visit counter, and printable **Resume** (`resume.html`)
* Filterable **Projects Grid** (`All`, `Web & UI`, `APIs & Tools`, `Games`) with persistent **Like (`♥`)** counters
* Bento **CSS Grid** Image Gallery wired to an accessible keyboard-navigable **Lightbox Modal**
* Contact section with one-click email copy, honeypot spam protection, and async submission

### Backend & Owner Inbox (`server.js`)
* Zero-dependency Node.js HTTP server (`node >= 20`) serving both static assets and REST APIs
* Pure-Node SMTP & email relay (`lib/mailer.js`) that delivers inquiries directly to `shashankshekharprakash01@gmail.com` (via Gmail SMTP App Password, Resend API, or Formspree fallback)
* Persistent JSON data store (`data/db.json`) with serialized atomic writes
* **Contact API** (`POST /api/contact`): validation, sanitization, honeypot detection, IP rate limiting, and direct email delivery
* **Analytics & Likes API** (`GET /api/portfolio`, `POST /api/visit`, `POST /api/projects/:id/like`)
* **Owner Admin Dashboard** (`/admin` / `admin.html`): passcode-protected inbox to view, filter, mark read/replied, and delete inquiries

---

## Project Structure

```text
Advanced-Portfolio-with-CSS-Grid/
│
├── index.html          # Main portfolio page
├── admin.html          # Owner inbox & analytics dashboard
├── resume.html         # Printable CV / Resume page
├── server.js           # Full-stack Node.js server & REST API
├── theme-switcher.js   # Frontend interactivity & API client
├── admin.js            # Admin dashboard client script
├── package.json
├── .env.example
│
├── lib/
│   └── mailer.js       # Direct SMTP, Resend & Formspree email delivery
│
├── css/
│   ├── layout.css
│   ├── main.css
│   └── animations.css
│
├── data/
│   └── db.json         # Persistent visits, project likes & messages
│
└── screenshots/        # Portfolio & project screenshots
```

---

## How to Run Locally

1. Clone or open the project folder.
2. Copy `.env.example` to `.env` and add your 16-character **Google App Password** in `SMTP_PASS` so contact submissions are sent directly via Gmail SMTP to `shashankshekharprakash01@gmail.com` (without `SMTP_PASS`, the backend uses `FORMSPREE_ENDPOINT` as fallback).
3. Start the full-stack server:

```bash
npm start
```

4. Open in your browser:
   * **Portfolio**: `http://localhost:3000`
   * **Resume**: `http://localhost:3000/resume`
   * **Owner Inbox**: `http://localhost:3000/admin` (default passcode: `shashank-admin-2026`)

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server health & uptime |
| `GET` | `/api/portfolio` | Live visit count & project likes |
| `POST` | `/api/visit` | Increment visit counter |
| `POST` | `/api/projects/:id/like` | Increment project appreciation count |
| `POST` | `/api/contact` | Validate & store contact inquiry |
| `GET` | `/api/messages` | List messages & analytics (`x-admin-key` required) |
| `PATCH` | `/api/messages/:id` | Update message status (`unread`, `read`, `replied`) |
| `DELETE` | `/api/messages/:id` | Delete a message (`x-admin-key` required) |

---

## Author

**Shashank Shekhar Prakash** — [GitHub](https://github.com/shashank-space)
