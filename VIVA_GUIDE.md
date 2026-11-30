# INT222 Viva Voce Preparation Guide
## Smart Curriculum Activity & Attendance App (Session 2026–27)

---

## 1. Project High-Level Introduction (Examiner ke samne 1 minute pitch)

**English:**
> "Good morning, Sir/Ma'am. My project is the **Smart Curriculum Activity & Attendance App**, developed strictly in accordance with the **INT222 Advanced Web Development** syllabus. It is a full-stack monolithic web application built using **Node.js**, **Express.js**, **MongoDB with Mongoose**, and a **Vanilla HTML5/CSS3/JavaScript** frontend. It enables teachers to manage student records, record daily attendance with strict duplicate-entry prevention, log curriculum activities such as lectures and lab sessions, and dynamically calculate student-wise attendance percentages."

**Simple Hinglish:**
> "Sir, yeh ek centralized attendance aur curriculum activity management portal hai. Isme teacher naye students add kar sakte hain, daily attendance (Present/Absent) mark kar sakte hain, aur har student ka exact attendance percentage auto-calculate hota hai. Isme duplicate roll number aur same date par duplicate attendance ko strictly validate kiya gaya hai."

---

## 2. Syllabus Mapping (Har Feature ka Unit Traceability)

| Module / Code File | Syllabus Unit | Specific Syllabus Topic Used | Technical Details |
| :--- | :--- | :--- | :--- |
| **`server.js`** | **Unit I & II** | Node core modules, HTTP & Express server, `app.use()`, `app.listen()` | Express instance, global middlewares, mounting route handlers. |
| **`config/db.js`** | **Unit I & IV** | Local Modules (`module.exports`), `async/await`, Mongoose Connection | Asynchronous database handshake using `mongoose.connect()`. |
| **`models/Student.js`** | **Unit IV** | Mongoose Schema, Data validation, Unique index | `name`, `rollNo` (unique constraint), `classSection`. |
| **`models/Attendance.js`**| **Unit IV** | Referential integrity (ObjectId `ref`), Compound Index | `{ student: 1, date: 1 }` unique compound index to prevent duplicate marks. |
| **`models/Activity.js`** | **Unit IV** | Schema Definition, Enums | Enums for Lecture, Lab, Seminar, Workshop categories. |
| **`routes/studentRoutes.js`**| **Unit II & IV**| `express.Router()`, HTTP Methods (`GET`, `POST`, `PUT`, `DELETE`), Status codes (`200`, `201`, `400`, `404`, `500`) | Full CRUD operations for Student management. |
| **`routes/attendanceRoutes.js`**| **Unit II & IV**| Request/Response, `.populate()`, Business logic validation | Linking Attendance documents with Student collection. |
| **`routes/activityRoutes.js`**| **Unit II & IV**| CRUD operations, sorting documents (`.sort({ date: -1 })`) | Activity management API endpoints. |
| **`routes/reportRoutes.js`**| **Unit II & IV**| Database Aggregations (`countDocuments`, `distinct`) | Real-time calculation of overall & student-wise attendance percentages. |
| **`public/` (Frontend)** | **Unit II & III**| Static Assets Serving (`express.static`), DOM APIs, Fetch API | Asynchronous UI without full-page reloads. |
| **`test-api.js`** | **Unit VI** | REST API testing | Automated verification of endpoints and status codes. |

---

## 3. Top 15 Viva Voce Questions & Answers

### Q1. What is Express.js and why did you use it over the basic Node.js `http` module?
- **Answer:** Node.js ka core `http` module bohot low-level hota hai jisme URL routing, body parsing, aur middleware chain manually likhna padta hai. Express.js ek minimal aur flexible web framework hai (Unit II) jo routing (`express.Router`), middleware support (`app.use`), aur standard response formatting (`res.json()`) bohot simple aur structured bana deta hai.

### Q2. How does the client communicate with the server in your project?
- **Answer:** Client (browser) standard **RESTful HTTP requests** (`GET`, `POST`, `PUT`, `DELETE`) bhejta hai browser ke native `fetch()` API ke through. Server `express.json()` middleware ke zariye request body ko parse karta hai aur response mein JSON payload aur proper HTTP status code (`200 OK`, `201 Created`, `400 Bad Request`) return karta hai.

### Q3. How does your app prevent duplicate attendance entries?
- **Answer:** Do levels par duplicate prevention hai:
  1. **Route Level (Logic):** `Attendance.findOne({ student, date })` query chalakar check karte hain ki kya us student ki us date par pehle se entry maujood hai. Agar haan, toh status code `400` ke sath error bhejte hain.
  2. **Database Level (Mongoose Index):** Schema mein `attendanceSchema.index({ student: 1, date: 1 }, { unique: true })` define kiya hai jo MongoDB engine level par duplicate prevent karta hai.

### Q4. What is the difference between SQL (PostgreSQL) and NoSQL (MongoDB)? Why did you choose MongoDB?
- **Answer:** SQL databases relational aur tabular format (rows & columns) mein data store karte hain with strict fixed schemas. MongoDB ek NoSQL document database hai jo JSON-like documents (BSON) store karta hai. Hamare syllabus (Unit IV) ke mutabik humne MongoDB aur Mongoose chuna kyunki yeh JavaScript-friendly hai aur unstructured academic activities aur attendance records ko easily store aur query kar leta hai.

### Q5. What is Mongoose and what is the role of a Schema?
- **Answer:** Mongoose ek **Object Data Modeling (ODM)** library hai MongoDB ke liye. MongoDB by default schema-less hota hai, lekin application level par data integrity maintain karne ke liye Mongoose **Schema** data types (`String`, `Date`, `ObjectId`), mandatory fields (`required`), validation rules, aur default values enforce karta hai.

### Q6. What does `populate()` do in Mongoose? Where have you used it?
- **Answer:** Mongoose mein `populate()` SQL ke `JOIN` ki tarah kaam karta hai. Hamare `Attendance` model mein sirf student ka `_id` store hota hai. Jab hum `Attendance.find().populate('student', 'name rollNo')` call karte hain, toh Mongoose automatically `Student` collection se student ka `name` aur `rollNo` fetch karke attendance document ke sath attach kar deta hai.

### Q7. What are Middlewares in Express? Which middlewares did you use?
- **Answer:** Middleware ek aisa function hota hai jo client request aane aur final route handler execute hone ke beech mein run hota hai (`req, res, next`). Hamne use kiya:
  - `express.json()`: Incoming JSON payloads ko parse karne ke liye.
  - `express.urlencoded()`: Form submissions handle karne ke liye.
  - `express.static()`: `public` folder ke HTML/CSS/JS files ko browser par serve karne ke liye.
  - Custom Global Error Handler: Unexpected server errors ko catch karke status `500` return karne ke liye.

### Q8. What formula was used for Attendance Percentage calculation?
- **Answer:** 
  $$\text{Attendance Percentage} = \left(\frac{\text{Total Present Classes}}{\text{Total Conducted Classes}}\right) \times 100$$
  - `Total Conducted Classes = Total Present + Total Absent` for that student.
  - Agar attendance $\ge 75\%$ hai, toh status "Satisfactory" (Green badge) show hota hai. Agar $< 75\%$ hai, toh "Low Attendance" (Red badge) alert display hota hai.

### Q9. What are HTTP Status Codes and why are they important?
- **Answer:**
  - `200 OK`: Request successfully process hui (e.g. Data fetch, update, delete).
  - `201 Created`: Naya resource successfully database mein create hua (e.g. Student registered, Attendance marked).
  - `400 Bad Request`: Client ne galat ya incomplete input diya (e.g. missing fields, duplicate roll number).
  - `404 Not Found`: Manga gaya record exist nahi karta.
  - `500 Internal Server Error`: Server-side unexpected crash ya error.

### Q10. What is `async/await` and why is it used?
- **Answer:** Node.js single-threaded event loop par kaam karta hai. Database operations (MongoDB queries) time-consuming (I/O bound) hoti hain. Agar synchronous code likhein toh poora server freeze ho jayega. `async/await` Promises ko readable aur synchronous-looking banata hai bina main thread ko block kiye.

---

## 4. How to Run the Application on Your Laptop

1. Open Terminal or PowerShell in the project directory:
   ```powershell
   cd "C:\Users\Lenovo\Desktop\web dev"
   ```
2. Start the application:
   ```powershell
   npm start
   ```
3. Open your web browser (Chrome, Edge, etc.) and visit:
   ```
   http://localhost:5000
   ```
4. To run automated REST API unit tests:
   ```powershell
   npm test
   ```
