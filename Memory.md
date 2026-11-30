# Project Memory & Progress Log

- **Project Name**: Smart Curriculum Activity & Attendance App
- **Subject**: INT222 – Advanced Web Development (Session 2026–27)
- **Status**: **100% Complete with Enhanced Academic Features**
- **Enhanced Milestones Completed**:
  1. **Quick Class Sheet View (Bulk Attendance)**:
     - Real classroom feature: Teacher can select date and mark the entire class at once.
     - "Mark All Present" & "Mark All Absent" shortcuts.
     - Single record form preserved alongside.
     - Handled via `POST /api/attendance/bulk` with Mongoose `bulkWrite(upsert)`.
  2. **CSV Export & Native Print Report**:
     - Export to CSV button generates dynamic downloadable `.csv` file using Vanilla JS `Blob`.
     - Print button formats the attendance table for clean A4 printing via CSS `@media print`.
  3. **Visual Analytics & Progress Bars**:
     - Visual Present vs Absent ratio breakdown bar on Dashboard.
     - Student-wise percentage progress bars directly in Reports table with color coding.
  4. **Activity Category Filter Chips**:
     - Filter curriculum activities by All, Lecture, Lab Session, Seminar, Workshop.
  5. **Live Search in Reports Table**:
     - Search student records by roll, name, class, or eligibility status.
