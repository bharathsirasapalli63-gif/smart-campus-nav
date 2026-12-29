# 360° Smart Campus Navigation & Management System — VIIT Duvvada

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/bharathsirasapalli63-gif/smart-campus-nav)

Full-stack web application for campus navigation, QR-code gate entry, multilingual guidance (English, Telugu, Hindi), verbatim 2D and 3D VIIT Duvvada campus maps, faculty dashboard, and secure management portal.

## Features

- **QR Entry Gates:** Unique scannable QR codes for `/?gate=main` (**Main Gate**) and `/?gate=back` (**Back Gate**) that pre-set the starting location automatically.
- **Multilingual UI:** English, Telugu (`తెలుగు`), and Hindi (`हिन्दी`) with consistent translation across menus, prompts, directions, and portals while keeping official building names and room codes intact.
- **Parent / Visitor Interface:** Embeds the 4-file VIIT Duvvada **2D campus map** (`/campus-2d/index.html`) synced to the scanned gate (`?from=auto_stand` or `?from=back_gate`), plus official tap-to-call helplines and a database-grounded **Campus AI Assistant**.
- **Enrolled Student Interface:** Embeds the **3D campus map** (`/campus-3d/index.html`) verbatim.
- **Faculty Portal:** Protected login with weekly timetable, classroom/lab allocations, classroom & period change requests, status tracking, and the 3D campus map tab.
- **Management Portal (`Smart Campus Control`):** Separate protected admin login with dynamic database statistics, 4 quick actions, and 4 primary sections:
  1. Campus Map Management
  2. Path Management
  3. Update Requests
  4. Basic Staff Access (+ Audit Log)

## Local Setup

Requires **Node.js 22+** (uses built-in `node:sqlite`).

```bash
npm install
cp .env.example .env
npm run build
npm start
```

Open `http://localhost:4000` (or `/?gate=main` / `/?gate=back`).

### Demo Accounts (local seeded SQLite DB)
- **Faculty:** `ananya.rao@viit.edu.in` / `Faculty@123`
- **Management:** `admin@viit.edu.in` / `Admin@123`

> **Security note:** Never place API keys in frontend source code. Optional external AI/TTS credentials belong strictly in server-side `.env` variables (see `.env.example`).
