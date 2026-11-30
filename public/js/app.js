// public/js/app.js
// Client-side Vanilla JavaScript for Smart Curriculum Activity & Attendance App
// Pure DOM manipulation, Fetch API (asynchronous HTTP calls)

// Global state
let allStudents = [];
let allAttendance = [];
let allActivities = [];
let allReports = [];
let currentCategoryFilter = 'All';

// ================= INITIALIZATION ================= //
document.addEventListener('DOMContentLoaded', () => {
    // Set default date in date pickers to today's local date (YYYY-MM-DD)
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('att-date').value = today;
    document.getElementById('act-date').value = today;
    document.getElementById('sheet-date').value = today;

    // Setup Tab Navigation
    setupTabs();

    // Setup Form Submissions
    setupStudentForms();
    setupAttendanceForms();
    setupActivityForms();

    // Setup Search and Filters
    setupFilters();

    // Initial Data Load
    loadAllData();
});

// ================= TAB NAVIGATION ================= //
function setupTabs() {
    const navButtons = document.querySelectorAll('.nav-btn');
    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.getAttribute('data-tab');
            switchTab(targetTab);
        });
    });
}

function switchTab(tabId) {
    document.querySelectorAll('.nav-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-tab') === tabId);
    });

    document.querySelectorAll('.tab-pane').forEach(pane => {
        pane.classList.toggle('active', pane.id === tabId);
    });

    if (tabId === 'dashboard-tab') loadDashboard();
    if (tabId === 'students-tab') loadStudents();
    if (tabId === 'attendance-tab') {
        loadStudentsDropdown();
        loadAttendance();
        loadAttendanceSheet();
    }
    if (tabId === 'activities-tab') loadActivities();
    if (tabId === 'reports-tab') loadReports();
}

// ================= TOAST NOTIFICATION HELPER ================= //
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${type === 'success' ? '✅' : '⚠️'}</span> <span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// ================= DATA LOADING ================= //
async function loadAllData() {
    await Promise.all([
        loadDashboard(),
        loadStudents(),
        loadAttendance(),
        loadActivities(),
        loadReports()
    ]);
}

// 1. Load Dashboard
async function loadDashboard() {
    try {
        const res = await fetch('/api/reports/dashboard');
        const result = await res.json();

        if (result.success) {
            const data = result.data;
            document.getElementById('dash-total-students').textContent = data.totalStudents;
            document.getElementById('dash-total-attendance').textContent = data.totalAttendance;
            document.getElementById('dash-total-activities').textContent = data.totalActivities;
            document.getElementById('dash-overall-percentage').textContent = data.overallPercentage;
            document.getElementById('dash-conducted-classes').textContent = data.totalClassesConducted;
            document.getElementById('dash-present-count').textContent = data.totalPresent;
            document.getElementById('dash-absent-count').textContent = data.totalAbsent;

            // Update visual ratio bar
            const total = data.totalAttendance;
            const presentPct = total > 0 ? Math.round((data.totalPresent / total) * 100) : 0;
            const absentPct = total > 0 ? (100 - presentPct) : 0;

            document.getElementById('ratio-present-pct').textContent = `${presentPct}%`;
            document.getElementById('ratio-absent-pct').textContent = `${absentPct}%`;
            document.getElementById('ratio-fill-present').style.width = `${presentPct}%`;
            document.getElementById('ratio-fill-absent').style.width = `${absentPct}%`;
        }

        renderRecentActivities();
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

// 2. Load Students
async function loadStudents(searchQuery = '') {
    try {
        const url = searchQuery ? `/api/students?search=${encodeURIComponent(searchQuery)}` : '/api/students';
        const res = await fetch(url);
        const result = await res.json();

        if (result.success) {
            allStudents = result.data;
            renderStudentsTable(allStudents);
            document.getElementById('student-count-badge').textContent = allStudents.length;
            loadStudentsDropdown();
        }
    } catch (error) {
        console.error('Error loading students:', error);
    }
}

function renderStudentsTable(students) {
    const tbody = document.getElementById('students-table-body');
    if (!students || students.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty-state">No students found.</td></tr>';
        return;
    }

    tbody.innerHTML = students.map(s => `
        <tr>
            <td><strong>${escapeHtml(s.rollNo)}</strong></td>
            <td>${escapeHtml(s.name)}</td>
            <td>${escapeHtml(s.classSection)}</td>
            <td>
                <div class="actions-cell">
                    <button class="btn btn-secondary btn-sm" onclick="openEditStudentModal('${s._id}', '${escapeHtml(s.name)}', '${escapeHtml(s.rollNo)}', '${escapeHtml(s.classSection)}')">✏️ Edit</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteStudent('${s._id}', '${escapeHtml(s.name)}')">🗑️ Delete</button>
                </div>
            </td>
        </tr>
    `).join('');
}

function loadStudentsDropdown() {
    const select = document.getElementById('att-student');
    if (!select) return;

    select.innerHTML = '<option value="">-- Choose Student --</option>' +
        allStudents.map(s => `<option value="${s._id}">${s.rollNo} - ${s.name} (${s.classSection})</option>`).join('');
}

// 3. Attendance Functions
function setAttendanceMode(mode) {
    const sheetView = document.getElementById('attendance-sheet-view');
    const singleView = document.getElementById('attendance-individual-view');
    const btnSheet = document.getElementById('btn-mode-sheet');
    const btnSingle = document.getElementById('btn-mode-single');

    if (mode === 'sheet') {
        sheetView.style.display = 'block';
        singleView.style.display = 'none';
        btnSheet.classList.add('active');
        btnSingle.classList.remove('active');
        loadAttendanceSheet();
    } else {
        sheetView.style.display = 'none';
        singleView.style.display = 'grid';
        btnSheet.classList.remove('active');
        btnSingle.classList.add('active');
    }
}

// Load Class Sheet View for Selected Date
async function loadAttendanceSheet() {
    const dateInput = document.getElementById('sheet-date');
    if (!dateInput) return;
    const selectedDate = dateInput.value;

    const tbody = document.getElementById('sheet-table-body');
    if (allStudents.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No students registered yet. Please add students first.</td></tr>';
        return;
    }

    // Fetch existing attendance records for this date
    try {
        const res = await fetch(`/api/attendance?date=${encodeURIComponent(selectedDate)}`);
        const result = await res.json();
        const existingMap = {};
        if (result.success && result.data) {
            result.data.forEach(rec => {
                if (rec.student) {
                    existingMap[rec.student._id] = rec;
                }
            });
        }

        tbody.innerHTML = allStudents.map(s => {
            const existing = existingMap[s._id];
            const isPresent = existing ? existing.status === 'Present' : true; // Default Present
            const remarks = existing ? (existing.remarks || '') : '';

            return `
                <tr data-student-id="${s._id}">
                    <td><strong>${escapeHtml(s.rollNo)}</strong></td>
                    <td>${escapeHtml(s.name)}</td>
                    <td>${escapeHtml(s.classSection)}</td>
                    <td style="text-align: center;">
                        <div class="radio-group" style="justify-content: center; gap: 0.5rem;">
                            <label class="radio-card radio-present" style="padding: 0.35rem 0.65rem; font-size: 0.8rem;">
                                <input type="radio" name="sheet-status-${s._id}" value="Present" ${isPresent ? 'checked' : ''}>
                                <span>Present</span>
                            </label>
                            <label class="radio-card radio-absent" style="padding: 0.35rem 0.65rem; font-size: 0.8rem;">
                                <input type="radio" name="sheet-status-${s._id}" value="Absent" ${!isPresent ? 'checked' : ''}>
                                <span>Absent</span>
                            </label>
                        </div>
                    </td>
                    <td>
                        <input type="text" class="sheet-remarks-input" placeholder="Remarks..." value="${escapeHtml(remarks)}" style="padding: 0.35rem 0.6rem; font-size: 0.84rem;">
                    </td>
                </tr>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading attendance sheet:', error);
    }
}

// Mark All Sheet Helper
function markAllSheet(status) {
    allStudents.forEach(s => {
        const radio = document.querySelector(`input[name="sheet-status-${s._id}"][value="${status}"]`);
        if (radio) radio.checked = true;
    });
}

// Save Attendance Sheet
async function saveAttendanceSheet() {
    const date = document.getElementById('sheet-date').value;
    if (!date) {
        showToast('Please select a valid date', 'error');
        return;
    }

    const rows = document.querySelectorAll('#sheet-table-body tr[data-student-id]');
    if (rows.length === 0) {
        showToast('No students to save', 'error');
        return;
    }

    const records = [];
    rows.forEach(row => {
        const studentId = row.getAttribute('data-student-id');
        const status = row.querySelector(`input[name="sheet-status-${studentId}"]:checked`)?.value || 'Present';
        const remarks = row.querySelector('.sheet-remarks-input')?.value || '';
        records.push({ student: studentId, status, remarks });
    });

    const saveBtn = document.getElementById('btn-save-sheet');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    try {
        const res = await fetch('/api/attendance/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ date, records })
        });
        const data = await res.json();

        if (data.success) {
            showToast(data.message, 'success');
            await loadAttendance();
            await loadDashboard();
            await loadReports();
        } else {
            showToast(data.message, 'error');
        }
    } catch (error) {
        showToast('Failed to save attendance sheet', 'error');
    } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '💾 Save Attendance Sheet';
    }
}

// Load Attendance History Table
async function loadAttendance(filterDate = '') {
    try {
        const url = filterDate ? `/api/attendance?date=${encodeURIComponent(filterDate)}` : '/api/attendance';
        const res = await fetch(url);
        const result = await res.json();

        if (result.success) {
            allAttendance = result.data;
            renderAttendanceTable(allAttendance);
        }
    } catch (error) {
        console.error('Error loading attendance:', error);
    }
}

function renderAttendanceTable(records) {
    const tbody = document.getElementById('attendance-table-body');
    if (!records || records.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No attendance records found.</td></tr>';
        return;
    }

    tbody.innerHTML = records.map(r => {
        const studentName = r.student ? escapeHtml(r.student.name) : '<em class="text-muted">Deleted Student</em>';
        const studentRoll = r.student ? escapeHtml(r.student.rollNo) : '-';
        const statusBadge = r.status === 'Present'
            ? '<span class="badge badge-success">Present</span>'
            : '<span class="badge badge-danger">Absent</span>';

        return `
            <tr>
                <td>${r.date}</td>
                <td><strong>${studentRoll}</strong></td>
                <td>${studentName}</td>
                <td>${statusBadge}</td>
                <td>${r.remarks ? escapeHtml(r.remarks) : '-'}</td>
                <td>
                    <div class="actions-cell">
                        <button class="btn btn-secondary btn-sm" onclick="openEditAttendanceModal('${r._id}', '${studentRoll}', '${studentName}', '${r.date}', '${r.status}', '${escapeHtml(r.remarks || '')}')">✏️ Edit</button>
                        <button class="btn btn-danger btn-sm" onclick="deleteAttendance('${r._id}')">🗑️ Delete</button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// 4. Curriculum Activities
async function loadActivities() {
    try {
        const res = await fetch('/api/activities');
        const result = await res.json();

        if (result.success) {
            allActivities = result.data;
            applyActivityFilter();
            document.getElementById('activity-count-badge').textContent = allActivities.length;
            renderRecentActivities();
        }
    } catch (error) {
        console.error('Error loading activities:', error);
    }
}

function filterActivitiesByCategory(category) {
    currentCategoryFilter = category;
    document.querySelectorAll('.category-chips .chip').forEach(chip => {
        chip.classList.toggle('active', chip.textContent.trim() === (category === 'Lab Session' ? 'Lab' : category));
    });
    applyActivityFilter();
}

function applyActivityFilter() {
    let filtered = allActivities;
    if (currentCategoryFilter !== 'All') {
        filtered = allActivities.filter(a => a.category === currentCategoryFilter);
    }
    renderActivitiesTable(filtered);
}

function renderActivitiesTable(activities) {
    const tbody = document.getElementById('activities-table-body');
    if (!activities || activities.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No curriculum activities recorded in this category.</td></tr>';
        return;
    }

    tbody.innerHTML = activities.map(act => {
        const catBadge = act.category === 'Lecture' ? 'badge-blue' :
                         act.category === 'Lab Session' ? 'badge-success' : 'badge-purple';

        return `
            <tr>
                <td>${act.date}</td>
                <td><strong>${escapeHtml(act.title)}</strong></td>
                <td><span class="badge ${catBadge}">${escapeHtml(act.category)}</span></td>
                <td>${escapeHtml(act.description)}</td>
                <td>
                    <div class="actions-cell">
                        <button class="btn btn-secondary btn-sm" onclick="openEditActivityModal('${act._id}', '${escapeHtml(act.title)}', '${act.category}', '${act.date}', '${escapeHtml(act.description)}')">✏️ Edit</button>
                        <button class="btn btn-danger btn-sm" onclick="deleteActivity('${act._id}', '${escapeHtml(act.title)}')">🗑️ Delete</button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function renderRecentActivities() {
    const container = document.getElementById('dash-recent-activities');
    if (!container) return;

    if (!allActivities || allActivities.length === 0) {
        container.innerHTML = '<p class="empty-state">No curriculum activities recorded yet.</p>';
        return;
    }

    const recents = allActivities.slice(0, 4);
    container.innerHTML = recents.map(act => `
        <div class="recent-item">
            <div>
                <div class="recent-title">${escapeHtml(act.title)}</div>
                <div class="recent-meta">${act.category} &bull; ${act.date}</div>
            </div>
            <span class="badge badge-blue">${act.category}</span>
        </div>
    `).join('');
}

// 5. Attendance Reports
async function loadReports() {
    try {
        const res = await fetch('/api/reports/student-summary');
        const result = await res.json();

        if (result.success) {
            allReports = result.data;
            renderReportsTable(allReports);
        }
    } catch (error) {
        console.error('Error loading reports:', error);
    }
}

function renderReportsTable(reportData) {
    const tbody = document.getElementById('reports-table-body');
    if (!reportData || reportData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty-state">No student records available for reporting.</td></tr>';
        return;
    }

    tbody.innerHTML = reportData.map(item => {
        const isEligible = item.percentage >= 75;
        const statusBadge = isEligible
            ? '<span class="badge badge-success">Satisfactory</span>'
            : '<span class="badge badge-danger">Low Attendance</span>';
        const progressColor = isEligible ? 'progress-green' : 'progress-red';

        return `
            <tr>
                <td><strong>${escapeHtml(item.rollNo)}</strong></td>
                <td>${escapeHtml(item.name)}</td>
                <td>${escapeHtml(item.classSection)}</td>
                <td style="text-align: center;">${item.totalConducted}</td>
                <td style="text-align: center;" class="text-green"><strong>${item.presentCount}</strong></td>
                <td style="text-align: center;" class="text-red"><strong>${item.absentCount}</strong></td>
                <td>
                    <div class="progress-table-cell">
                        <div class="progress-track">
                            <div class="progress-bar-fill ${progressColor}" style="width: ${Math.min(item.percentage, 100)}%;"></div>
                        </div>
                        <span style="font-weight: 700; min-width: 45px;">${item.percentage.toFixed(2)}%</span>
                    </div>
                </td>
                <td>${statusBadge}</td>
            </tr>
        `;
    }).join('');
}

// Export Reports to CSV File
function exportReportsCSV() {
    if (!allReports || allReports.length === 0) {
        showToast('No report data available to export', 'error');
        return;
    }

    let csvContent = 'Roll Number,Student Name,Class,Conducted Classes,Present Classes,Absent Classes,Attendance Percentage,Eligibility Status\n';

    allReports.forEach(item => {
        const row = [
            `"${item.rollNo}"`,
            `"${item.name}"`,
            `"${item.classSection}"`,
            item.totalConducted,
            item.presentCount,
            item.absentCount,
            `"${item.percentage.toFixed(2)}%"`,
            `"${item.status}"`
        ];
        csvContent += row.join(',') + '\n';
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Attendance_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Report exported as CSV successfully!', 'success');
}

// Print Report
function printReport() {
    window.print();
}

// ================= FORM SUBMISSION HANDLERS ================= //
function setupStudentForms() {
    const addForm = document.getElementById('add-student-form');
    addForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('student-name').value.trim();
        const rollNo = document.getElementById('student-roll').value.trim();
        const classSection = document.getElementById('student-class').value.trim();

        try {
            const res = await fetch('/api/students', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, rollNo, classSection })
            });
            const data = await res.json();

            if (data.success) {
                showToast(data.message, 'success');
                addForm.reset();
                await loadStudents();
                await loadDashboard();
                await loadReports();
                await loadAttendanceSheet();
            } else {
                showToast(data.message, 'error');
            }
        } catch (error) {
            showToast('Failed to add student. Please check server.', 'error');
        }
    });

    const editForm = document.getElementById('edit-student-form');
    editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-student-id').value;
        const name = document.getElementById('edit-student-name').value.trim();
        const rollNo = document.getElementById('edit-student-roll').value.trim();
        const classSection = document.getElementById('edit-student-class').value.trim();

        try {
            const res = await fetch(`/api/students/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, rollNo, classSection })
            });
            const data = await res.json();

            if (data.success) {
                showToast(data.message, 'success');
                closeModal('edit-student-modal');
                await loadStudents();
                await loadAttendance();
                await loadReports();
                await loadAttendanceSheet();
            } else {
                showToast(data.message, 'error');
            }
        } catch (error) {
            showToast('Failed to update student.', 'error');
        }
    });
}

async function deleteStudent(id, name) {
    if (!confirm(`Are you sure you want to delete student "${name}"? This will also remove their attendance records.`)) {
        return;
    }

    try {
        const res = await fetch(`/api/students/${id}`, { method: 'DELETE' });
        const data = await res.json();

        if (data.success) {
            showToast(data.message, 'success');
            await loadStudents();
            await loadAttendance();
            await loadDashboard();
            await loadReports();
            await loadAttendanceSheet();
        } else {
            showToast(data.message, 'error');
        }
    } catch (error) {
        showToast('Error deleting student.', 'error');
    }
}

function setupAttendanceForms() {
    const markForm = document.getElementById('mark-attendance-form');
    markForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const student = document.getElementById('att-student').value;
        const date = document.getElementById('att-date').value;
        const status = document.querySelector('input[name="att-status"]:checked').value;
        const remarks = document.getElementById('att-remarks').value.trim();

        if (!student) {
            showToast('Please select a student', 'error');
            return;
        }

        try {
            const res = await fetch('/api/attendance', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ student, date, status, remarks })
            });
            const data = await res.json();

            if (data.success) {
                showToast(data.message, 'success');
                document.getElementById('att-remarks').value = '';
                await loadAttendance();
                await loadDashboard();
                await loadReports();
            } else {
                showToast(data.message, 'error');
            }
        } catch (error) {
            showToast('Failed to record attendance.', 'error');
        }
    });

    const editForm = document.getElementById('edit-attendance-form');
    editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-att-id').value;
        const status = document.querySelector('input[name="edit-att-status"]:checked').value;
        const remarks = document.getElementById('edit-att-remarks').value.trim();

        try {
            const res = await fetch(`/api/attendance/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status, remarks })
            });
            const data = await res.json();

            if (data.success) {
                showToast(data.message, 'success');
                closeModal('edit-attendance-modal');
                await loadAttendance();
                await loadDashboard();
                await loadReports();
            } else {
                showToast(data.message, 'error');
            }
        } catch (error) {
            showToast('Failed to update attendance.', 'error');
        }
    });
}

async function deleteAttendance(id) {
    if (!confirm('Are you sure you want to delete this attendance entry?')) {
        return;
    }

    try {
        const res = await fetch(`/api/attendance/${id}`, { method: 'DELETE' });
        const data = await res.json();

        if (data.success) {
            showToast(data.message, 'success');
            await loadAttendance();
            await loadDashboard();
            await loadReports();
            await loadAttendanceSheet();
        } else {
            showToast(data.message, 'error');
        }
    } catch (error) {
        showToast('Error deleting attendance.', 'error');
    }
}

function setupActivityForms() {
    const addForm = document.getElementById('add-activity-form');
    addForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = document.getElementById('act-title').value.trim();
        const category = document.getElementById('act-category').value;
        const date = document.getElementById('act-date').value;
        const description = document.getElementById('act-description').value.trim();

        try {
            const res = await fetch('/api/activities', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title, category, date, description })
            });
            const data = await res.json();

            if (data.success) {
                showToast(data.message, 'success');
                addForm.reset();
                document.getElementById('act-date').value = new Date().toISOString().split('T')[0];
                await loadActivities();
                await loadDashboard();
            } else {
                showToast(data.message, 'error');
            }
        } catch (error) {
            showToast('Failed to add activity.', 'error');
        }
    });

    const editForm = document.getElementById('edit-activity-form');
    editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-act-id').value;
        const title = document.getElementById('edit-act-title').value.trim();
        const category = document.getElementById('edit-act-category').value;
        const date = document.getElementById('edit-act-date').value;
        const description = document.getElementById('edit-act-description').value.trim();

        try {
            const res = await fetch(`/api/activities/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title, category, date, description })
            });
            const data = await res.json();

            if (data.success) {
                showToast(data.message, 'success');
                closeModal('edit-activity-modal');
                await loadActivities();
                await loadDashboard();
            } else {
                showToast(data.message, 'error');
            }
        } catch (error) {
            showToast('Failed to update activity.', 'error');
        }
    });
}

async function deleteActivity(id, title) {
    if (!confirm(`Are you sure you want to delete activity "${title}"?`)) {
        return;
    }

    try {
        const res = await fetch(`/api/activities/${id}`, { method: 'DELETE' });
        const data = await res.json();

        if (data.success) {
            showToast(data.message, 'success');
            await loadActivities();
            await loadDashboard();
        } else {
            showToast(data.message, 'error');
        }
    } catch (error) {
        showToast('Error deleting activity.', 'error');
    }
}

// ================= SEARCH & FILTERS SETUP ================= //
function setupFilters() {
    // Student Search (debounced)
    const searchInput = document.getElementById('student-search-input');
    let debounceTimer;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            loadStudents(e.target.value.trim());
        }, 250);
    });

    // Attendance Date Filter
    const dateFilter = document.getElementById('att-filter-date');
    dateFilter.addEventListener('change', (e) => {
        loadAttendance(e.target.value);
    });

    const clearBtn = document.getElementById('btn-clear-att-filter');
    clearBtn.addEventListener('click', () => {
        dateFilter.value = '';
        loadAttendance();
    });

    // Sheet Date Picker Change
    const sheetDate = document.getElementById('sheet-date');
    sheetDate.addEventListener('change', () => {
        loadAttendanceSheet();
    });

    // Reports Search Filter
    const reportSearch = document.getElementById('report-search-input');
    reportSearch.addEventListener('input', (e) => {
        const term = e.target.value.trim().toLowerCase();
        if (!term) {
            renderReportsTable(allReports);
            return;
        }
        const filtered = allReports.filter(item =>
            item.name.toLowerCase().includes(term) ||
            item.rollNo.toLowerCase().includes(term) ||
            item.classSection.toLowerCase().includes(term) ||
            item.status.toLowerCase().includes(term)
        );
        renderReportsTable(filtered);
    });
}

// ================= MODAL HELPERS ================= //
function openEditStudentModal(id, name, rollNo, classSection) {
    document.getElementById('edit-student-id').value = id;
    document.getElementById('edit-student-name').value = name;
    document.getElementById('edit-student-roll').value = rollNo;
    document.getElementById('edit-student-class').value = classSection;
    document.getElementById('edit-student-modal').classList.add('active');
}

function openEditAttendanceModal(id, rollNo, name, date, status, remarks) {
    document.getElementById('edit-att-id').value = id;
    document.getElementById('edit-att-info').textContent = `Student: ${name} (${rollNo}) | Date: ${date}`;
    document.querySelector(`input[name="edit-att-status"][value="${status}"]`).checked = true;
    document.getElementById('edit-att-remarks').value = remarks || '';
    document.getElementById('edit-attendance-modal').classList.add('active');
}

function openEditActivityModal(id, title, category, date, description) {
    document.getElementById('edit-act-id').value = id;
    document.getElementById('edit-act-title').value = title;
    document.getElementById('edit-act-category').value = category;
    document.getElementById('edit-act-date').value = date;
    document.getElementById('edit-act-description').value = description;
    document.getElementById('edit-activity-modal').classList.add('active');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

function escapeHtml(str) {
    if (!str) return '';
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
