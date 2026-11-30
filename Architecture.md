# Application Architecture

## 1. System Overview
The **Smart Curriculum Activity & Attendance App** uses a clean, beginner-friendly **Monolithic MVC Architecture**.
Everything is contained in a single Node.js/Express application that serves both the REST API endpoints and the frontend static assets.

```
+----------------------------------------------------------------+
|                   Frontend (Public Static Client)              |
|        HTML5 (index.html) + CSS3 (style.css) + Vanilla JS       |
+----------------------------------------------------------------+
                               │
                               │ Fetch API (HTTP JSON)
                               ▼
+----------------------------------------------------------------+
|                 Backend Server (Node.js & Express.js)           |
|                                                                |
|  [server.js]                                                   |
|   ├── Built-in Middleware (express.json, express.static)       |
|   └── Routes Dispatcher                                        |
|        ├── /api/students    --> studentRoutes.js               |
|        ├── /api/attendance  --> attendanceRoutes.js            |
|        ├── /api/activities  --> activityRoutes.js              |
|        └── /api/dashboard   --> aggregated statistics          |
+----------------------------------------------------------------+
                               │
                               │ Mongoose ODM
                               ▼
+----------------------------------------------------------------+
|                     Database Tier (MongoDB)                    |
|  - Collection: students                                        |
|  - Collection: attendances                                     |
|  - Collection: activities                                      |
+----------------------------------------------------------------+
```

---

## 2. Component Breakdown

### A. Presentation Layer (Frontend - `public/`)
- Pure HTML5, CSS3, and modern Vanilla JavaScript (ES6+).
- Uses standard browser `fetch()` to communicate with backend REST endpoints asynchronously.
- No heavy frontend build tools, compilers, or bundlers (Webpack, Vite, etc.) required.

### B. Application & Routing Layer (Backend - `server.js` & `routes/`)
- **`server.js`**: Initializes the Express app, establishes database connection via `config/db.js`, registers global middlewares, mounts API routes, and serves static files from `public/`.
- **`routes/`**: Modularity using `express.Router()` (Unit II topic) to keep endpoints separated cleanly by entity:
  - `studentRoutes.js`
  - `attendanceRoutes.js`
  - `activityRoutes.js`

### C. Data Persistence Layer (Database - `models/` & MongoDB)
- **Mongoose**: Object Data Modeling (ODM) library (Unit IV topic).
- Strong schema definitions, built-in validation (e.g. required fields, unique roll numbers, enum for Present/Absent).
- Proper referential relationship between Attendance and Student documents.

---

## 3. Data Flow
1. **User Action**: User submits a form (e.g., adds a student or marks attendance) in the browser.
2. **Client Fetch**: `app.js` captures the `submit` event, prevents default page refresh, extracts form fields, and makes an HTTP request (`POST /api/...`) with a JSON payload.
3. **Route Handling**: Express router receives the request, parses the JSON body via `express.json()`, and executes the controller logic.
4. **Database Query**: Mongoose model validates the schema constraints and performs the operation (`save()`, `find()`, `findByIdAndUpdate()`, etc.) on MongoDB.
5. **Response**: Express sends an HTTP status code (`201 Created`, `200 OK`, or `400 Bad Request`) with a JSON response.
6. **UI Update**: Client JavaScript reads the response and updates the DOM table/dashboard dynamically without reloading the entire page.
