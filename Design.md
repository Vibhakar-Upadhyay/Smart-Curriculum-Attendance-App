# UI & Page Design Specification

## 1. UI Principles
- **Clean & Professional**: Suitable for academic evaluation.
- **Mobile-Friendly & Responsive**: Flexible CSS flexbox/grid layout that adapts seamlessly to desktop and smartphone screens.
- **Single-Page Application (SPA) UX**: Uses clean tab navigation so the user doesn't face jarring full-page refreshes.
- **Feedback & Feedback States**: Clear success and error notifications on form submissions.

## 2. Page Structure & Tabs
- **Header**: Application Title ("Smart Curriculum Activity & Attendance App") and subtitle ("Centralized Academic & Attendance Management System").
- **Navigation Bar**: Clean tab buttons:
  1. 📊 Dashboard
  2. 🎓 Students
  3. 📝 Attendance
  4. 📅 Activities
  5. 📈 Reports
- **Main Content Area**:
  - **Tab 1: Dashboard**: 4 key metric cards (Total Students, Total Attendance Logged, Total Activities, Overall Attendance %).
  - **Tab 2: Students**: Add Student Form (Name, Roll Number, Class) + Live Student Table with Edit/Delete action buttons.
  - **Tab 3: Attendance**: Mark Attendance Form (Date picker, Student selector, Status radio buttons) + Attendance Records History Table.
  - **Tab 4: Activities**: Add Activity Form (Title, Category, Date, Description) + Activity Cards/Table with Edit/Delete buttons.
  - **Tab 5: Reports**: Comprehensive student-wise summary table showing Conducted, Present, Absent, and Percentage with status tags (e.g. Green for $\ge 75\%$, Red for $< 75\%$).
- **Footer**: Standard clean academic footer with no personal identifying info.
