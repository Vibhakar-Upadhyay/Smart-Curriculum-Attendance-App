# CampusPulse — Smart Curriculum Activity & Attendance Portal

An institutional-grade academic attendance, student directory, and curriculum activity management system built with **Node.js**, **Express.js**, **MongoDB (Mongoose)**, and pure **HTML5 / CSS3 / Vanilla JavaScript**.

---

## Key Capabilities

- **Role-Based Portal Login (Admin, Faculty, Student)**: Dedicated login tabs on the sign-in screen with signed `HttpOnly` session cookies (`scrypt` + HMAC-SHA256) and strict API-level RBAC:
  - **Admin**: Full institutional control — manage students (add/edit/delete/bulk CSV), mark & edit attendance, manage curriculum sessions, view/export/print reports, manage faculty accounts, and configure institute settings/backups.
  - **Faculty**: Academic operations — manage classroom attendance, log curriculum sessions, and inspect/export reports.
  - **Student**: Read-only personal portal — view **only** their own attendance percentage, date-wise attendance history, and scheduled/completed classes for their batch.
- **Executive Dashboard & Live SVG Analytics**: Real-time KPIs, 14-day attendance trend chart, class-wise comparison bars, and automated `< threshold%` shortage watchlist.
- **Students Directory & Bulk CSV Import**: Manage student profiles, guardian phone numbers, enrollment status, click-through attendance timelines, and bulk CSV roster import/export.
- **Daily Attendance Register**: Batch-filtered **Class Sheet View** with live Present/Absent counters, plus individual entry form, duplicate prevention (`{ student, date }` compound unique index), and audit history log.
- **Curriculum & Academic Log**: Track lectures, lab sessions, seminars, workshops, and assessments with batch, instructor, duration, and completion status.
- **Official Compliance Reports**: Configurable minimum attendance threshold (default `75%`), class/eligibility filters, CSV export, and A4 print stylesheet with institute header & signatory lines.
- **Institute Configuration & Backups**: Customize institute name, department, academic session, manage faculty accounts, download full JSON database backups, or load/reset sample data.

---

## Prerequisites

1. **Node.js** (v18 or higher)
2. **MongoDB** (local MongoDB Community Server or MongoDB Atlas connection string in `.env`)

---

## How to Run Locally

1. Configure `.env` (already set up for local MongoDB):
   ```env
   PORT=5000
   MONGODB_URI=mongodb://127.0.0.1:27017/curriculum_attendance_db
   ```
2. Ensure MongoDB is running (`net start MongoDB` on Windows, or `mongod --dbpath ./data/db`).
3. Install dependencies (if needed):
   ```powershell
   npm install
   ```
4. Start the server:
   ```powershell
   npm start
   ```
5. Open **http://localhost:5000** in your browser.
   - **Admin Login**: Username `admin` / Password `admin123` (first-time default; update in **Institute Settings**).
   - **Student Login**: Roll Number as username & password (e.g. `CSE2601` / `CSE2601`), unless a custom password is set when adding/editing the student or changed by the student.

---

## Automated API Verification

```powershell
npm test
```
