# Project Requirements Document (PRD)

## Project Title
**Smart Curriculum Activity & Attendance App**

---

## 1. Project Overview & Objective
- **Course**: INT222 – Advanced Web Development (Session 2026–27)
- **Objective**: Develop a simple, robust, and beginner-friendly web application for college teachers/admins to digitally manage student records, track daily classroom attendance, manage curriculum activities, and view attendance summary reports.
- **Key Philosophy**: Simplicity, 100% syllabus compliance, pure vanilla frontend (No complex frameworks), clean monolithic Node.js/Express backend, and persistent MongoDB storage.

---

## 2. Target Users
- **Primary User**: College Faculty / Class Teacher / Admin.
- **Usage**: Managing class students, recording attendance per date, logging activities (workshops, lectures, seminars), and generating attendance percentage reports.

---

## 3. Approved Tech Stack
- **Backend Runtime**: Node.js
- **Backend Framework**: Express.js (Monolithic REST API)
- **Database**: MongoDB (with Mongoose ODM)
- **Frontend**: HTML5, CSS3, Vanilla JavaScript (DOM manipulation & Fetch API)
- **Validation**: Custom validation / Express validation
- **Architecture**: Monolithic MVC-inspired architecture (Routes, Controllers/Models, Public Static Assets)

---

## 4. In-Scope Modules & Essential Features

### Module 1: Dashboard
- Summary cards displaying live data from MongoDB:
  - Total Registered Students
  - Total Attendance Records Logged
  - Total Curriculum Activities Logged
  - Overall Class Attendance Percentage

### Module 2: Student Management
- Add new student (Name, Roll Number, Class/Section).
- Prevent duplicate roll numbers.
- View list of all registered students in a clean table.
- Edit/Update student details.
- Delete student record.
- Search/Filter student by Roll Number or Name.

### Module 3: Attendance Management
- Mark attendance for a selected date.
- Choose student and select status: **Present** or **Absent**.
- Prevent duplicate attendance entries for the same student on the same date.
- View date-wise and student-wise attendance logs.
- Update/Correct attendance status if wrongly marked.

### Module 4: Curriculum Activity Management
- Add an activity (Title, Description, Date, Category e.g., Lecture, Lab, Seminar, Workshop).
- View all scheduled or completed activities.
- Edit/Update activity details.
- Delete activity.

### Module 5: Reports & Analytics
- Student-wise attendance summary table:
  - Student Name & Roll Number
  - Total Classes Conducted
  - Total Classes Attended (Present)
  - Total Classes Missed (Absent)
  - Calculated Percentage: $\text{Percentage} = \frac{\text{Total Present}}{\text{Total Conducted}} \times 100$
- Visual indicators (e.g., Warning if attendance < 75%).

---

## 5. Excluded Features (Out of Scope)
- ❌ No React, Angular, Vue, Tailwind, or Bootstrap.
- ❌ No real-time Socket.IO chat rooms (unnecessary complexity).
- ❌ No complex multi-role JWT/RBAC systems (basic clean sessions/admin check if needed, or open local access for demonstration).
- ❌ No PostgreSQL/Prisma (strictly sticking to MongoDB as per syllabus primary database).
- ❌ No AI/LLM embeddings or prompt engineering integrations.
- ❌ No fake buttons, dummy charts, or hardcoded mock data.

---

## 6. Syllabus Compliance (INT222)
- **Unit I**: Node.js module system (`require`), npm, core modules (`fs`, `path`), asynchronous programming (`async/await`, Promises).
- **Unit II**: Express.js server, Routing (`express.Router`), Request/Response objects, HTTP methods (`GET`, `POST`, `PUT`, `DELETE`), Status codes (`200`, `201`, `400`, `404`, `500`), Error handling middleware.
- **Unit III**: Express built-in middleware (`express.json()`, `express.static()`), request logging.
- **Unit IV**: MongoDB & Mongoose schemas, models, data types, validation, and full CRUD operations.
- **Unit VI**: REST API testing, Git version control.

---

## 7. Success & Acceptance Criteria
1. Backend starts cleanly with `npm start` or `node server.js`.
2. Connects to MongoDB database with clear console status.
3. Every CRUD operation across Students, Attendance, and Activities functions end-to-end.
4. Attendance percentage formula calculates accurately.
5. Code is easily understandable and explainable in a viva voce examination.
