// public/js/app.js
// Client-side Vanilla JavaScript for CampusPulse Institutional ERP

let allStudents = [];
let allClasses = [];
let allAttendance = [];
let allActivities = [];
let allReports = [];
let currentSettings = {
    instituteName: 'Apex Institute of Technology & Sciences',
    departmentName: 'Department of Computer Science & Engineering',
    academicSession: '2026–27',
    attendanceThreshold: 75,
    signatoryTitle: 'Head of Department',
    requireAuth: true
};
let currentUser = null;
let selectedLoginRole = 'Admin';
let currentCategoryFilter = 'All';
let confirmResolver = null;

const TAB_TITLES = {
    'dashboard-tab': 'Academic Dashboard',
    'students-tab': 'Students Directory',
    'attendance-tab': 'Daily Attendance Register',
    'activities-tab': 'Curriculum & Academic Log',
    'reports-tab': 'Attendance Compliance Reports',
    'settings-tab': 'Institute Configuration',
    'student-attendance-tab': 'My Attendance',
    'student-classes-tab': 'My Classes & Schedule',
    'my-account-tab': 'Account Security'
};

const ROLE_LOGIN_META = {
    Admin: {
        title: 'Administrator Portal',
        desc: 'Full institutional control: manage students, attendance, reports, and system settings.',
        userLabel: 'Admin Username',
        placeholder: 'e.g. admin',
        btnText: 'Sign In as Admin'
    },
    Faculty: {
        title: 'Faculty Portal',
        desc: 'Manage daily classroom attendance, log curriculum sessions, and inspect attendance reports.',
        userLabel: 'Faculty Username',
        placeholder: 'e.g. faculty',
        btnText: 'Sign In as Faculty'
    },
    Student: {
        title: 'Student Portal',
        desc: 'View your personal attendance register, eligibility percentage, and scheduled classes.',
        userLabel: 'Roll Number / Username',
        placeholder: 'e.g. CSE2601',
        btnText: 'Sign In as Student'
    }
};

// ================= UTILITIES ================= //
function getLocalDateStr(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function getInitials(name) {
    if (!name) return 'FA';
    const parts = name.trim().split(/\s+/);
    return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(24px)';
        setTimeout(() => toast.remove(), 260);
    }, 3400);
}

async function apiFetch(url, options = {}) {
    const res = await fetch(url, options);
    const data = await res.json();
    if (res.status === 401 && !url.includes('/api/auth/')) {
        showAuthScreen();
    }
    return { ok: res.ok, status: res.status, data };
}

function customConfirm(title, message, okLabel = 'Confirm') {
    return new Promise((resolve) => {
        confirmResolver = resolve;
        document.getElementById('confirm-modal-title').textContent = title;
        document.getElementById('confirm-modal-message').textContent = message;
        document.getElementById('confirm-modal-ok').textContent = okLabel;
        openModal('confirm-modal');
    });
}

function resolveConfirmModal(result) {
    closeModal('confirm-modal');
    if (confirmResolver) {
        const fn = confirmResolver;
        confirmResolver = null;
        fn(result);
    }
}

// ================= INITIALIZATION ================= //
document.addEventListener('DOMContentLoaded', async () => {
    const today = getLocalDateStr();
    const attDate = document.getElementById('att-date');
    const sheetDate = document.getElementById('sheet-date');
    if (attDate) attDate.value = today;
    if (sheetDate) sheetDate.value = today;

    setupNavigation();
    setupAuthHandlers();
    setupStudentHandlers();
    setupAttendanceHandlers();
    setupActivityHandlers();
    setupReportHandlers();
    setupSettingsHandlers();
    setupGlobalSearch();
    setupKeyboardShortcuts();

    await bootstrapApp();
});

async function bootstrapApp() {
    await loadPublicBranding();

    try {
        const { data } = await apiFetch('/api/auth/status');
        if (!data.success) return;

        const { authenticated, requireAuth, hasDefaultAdmin, user } = data.data;
        currentUser = user;
        updateLoginRoleUI(selectedLoginRole);

        if (requireAuth && !authenticated) {
            showAuthScreen();
        } else {
            await enterAppShell(user, requireAuth, hasDefaultAdmin);
        }
    } catch (err) {
        console.error('Bootstrap failed:', err);
        showToast('Failed to initialize portal. Check server connection.', 'error');
    }
}

async function loadPublicBranding() {
    try {
        const { data } = await apiFetch('/api/settings/public');
        if (data.success && data.data) {
            applyInstituteBranding(data.data);
        }
    } catch (err) {
        console.error('Branding load error:', err);
    }
}

function applyInstituteBranding(settings) {
    currentSettings = { ...currentSettings, ...settings };

    document.getElementById('auth-institute-name').textContent = settings.instituteName;
    document.getElementById('auth-institute-sub').textContent = `${settings.departmentName} • Academic Session ${settings.academicSession}`;

    document.getElementById('sidebar-institute-name').textContent = settings.instituteName;
    document.getElementById('sidebar-session').textContent = `Session ${settings.academicSession}`;
    document.getElementById('topbar-subtitle').textContent = `${settings.departmentName} • Session ${settings.academicSession}`;
    document.getElementById('footer-institute-text').textContent = settings.instituteName;

    document.getElementById('dash-threshold-label').textContent = `${settings.attendanceThreshold}%`;
    document.getElementById('report-threshold-text').textContent = `${settings.attendanceThreshold}%`;

    // Print header values
    document.getElementById('print-institute-name').textContent = settings.instituteName;
    document.getElementById('print-department-name').textContent = settings.departmentName;
    document.getElementById('print-session-label').textContent = `Academic Session: ${settings.academicSession}`;
    document.getElementById('print-signatory-title').textContent = settings.signatoryTitle || 'Head of Department';
}

function showAuthScreen() {
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
    document.getElementById('auth-error-banner').classList.add('hidden');
}

function applyRoleAccess(role) {
    document.querySelectorAll('[data-roles]').forEach(el => {
        const allowed = (el.getAttribute('data-roles') || '').split(',').map(r => r.trim());
        el.classList.toggle('hidden', !allowed.includes(role));
    });
}

async function enterAppShell(user, requireAuth, hasDefaultAdmin) {
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');

    const activeRole = user ? user.role : 'Admin';
    applyRoleAccess(activeRole);

    const displayName = user ? user.fullName : 'Portal Kiosk';
    const displayRole = user ? `${user.role}${user.designation ? ' • ' + user.designation : ''}` : 'Open Local Mode';

    document.getElementById('sidebar-user-name').textContent = displayName;
    document.getElementById('sidebar-user-role').textContent = displayRole;
    document.getElementById('sidebar-user-avatar').textContent = getInitials(displayName);

    const logoutBtn = document.getElementById('btn-logout');
    logoutBtn.classList.toggle('hidden', !user);

    const pwAlert = document.getElementById('default-pw-alert');
    pwAlert.classList.toggle('hidden', !(requireAuth && hasDefaultAdmin && user && user.role === 'Admin'));

    if (activeRole === 'Student') {
        const metaEl = document.getElementById('my-account-meta');
        if (metaEl && user) {
            metaEl.textContent = `${user.fullName} (@${user.username}) • Student Account`;
        }
        switchTab('student-attendance-tab');
        return;
    }

    if (activeRole === 'Faculty') {
        const metaEl = document.getElementById('my-account-meta');
        if (metaEl && user) {
            metaEl.textContent = `${user.fullName} (@${user.username}) • Faculty Account`;
        }
    }

    document.getElementById('dash-date-banner').textContent =
        `Academic Overview • ${new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`;

    switchTab('dashboard-tab');
    await loadAllData();
}

// ================= AUTH HANDLERS ================= //
function updateLoginRoleUI(role) {
    selectedLoginRole = role;
    const meta = ROLE_LOGIN_META[role] || ROLE_LOGIN_META.Admin;

    document.querySelectorAll('.role-tab').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-login-role') === role);
    });

    document.getElementById('auth-role-title').textContent = meta.title;
    document.getElementById('auth-role-desc').textContent = meta.desc;
    document.getElementById('login-username-label').innerHTML = `${meta.userLabel} <span class="req">*</span>`;
    document.getElementById('login-username').placeholder = meta.placeholder;
    document.getElementById('btn-login-submit').textContent = meta.btnText;
    document.getElementById('auth-error-banner').classList.add('hidden');
}

function setupAuthHandlers() {
    document.querySelectorAll('.role-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            updateLoginRoleUI(tab.getAttribute('data-login-role'));
        });
    });

    const loginForm = document.getElementById('login-form');
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value;
        const errBanner = document.getElementById('auth-error-banner');
        const submitBtn = document.getElementById('btn-login-submit');

        errBanner.classList.add('hidden');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Signing in...';

        try {
            const { ok, data } = await apiFetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password, expectedRole: selectedLoginRole })
            });

            if (ok && data.success) {
                loginForm.reset();
                await bootstrapApp();
                showToast(data.message, 'success');
            } else {
                errBanner.textContent = data.message || 'Sign in failed';
                errBanner.classList.remove('hidden');
            }
        } catch {
            errBanner.textContent = 'Server unreachable. Please verify backend is running.';
            errBanner.classList.remove('hidden');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = (ROLE_LOGIN_META[selectedLoginRole] || ROLE_LOGIN_META.Admin).btnText;
        }
    });

    document.getElementById('btn-logout').addEventListener('click', async () => {
        await apiFetch('/api/auth/logout', { method: 'POST' });
        currentUser = null;
        await bootstrapApp();
        showToast('Signed out cleanly', 'success');
    });
}

// ================= NAVIGATION & SIDEBAR ================= //
function setupNavigation() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            switchTab(btn.getAttribute('data-tab'));
            closeMobileSidebar();
        });
    });

    document.getElementById('btn-mobile-menu').addEventListener('click', () => {
        document.getElementById('app-sidebar').classList.add('open');
        document.getElementById('sidebar-backdrop').classList.add('open');
    });

    document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileSidebar);
}

function closeMobileSidebar() {
    document.getElementById('app-sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');
}

function switchTab(tabId) {
    document.querySelectorAll('.nav-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-tab') === tabId);
    });
    document.querySelectorAll('.tab-pane').forEach(pane => {
        pane.classList.toggle('active', pane.id === tabId);
    });
    document.getElementById('topbar-title').textContent = TAB_TITLES[tabId] || 'Academic Portal';

    if (tabId === 'dashboard-tab') loadDashboard();
    if (tabId === 'students-tab') loadStudents();
    if (tabId === 'attendance-tab') {
        loadStudentsDropdown();
        loadAttendance();
        loadAttendanceSheet();
    }
    if (tabId === 'activities-tab') loadActivities();
    if (tabId === 'reports-tab') loadReports();
    if (tabId === 'settings-tab') loadSettingsTab();
    if (tabId === 'student-attendance-tab' || tabId === 'student-classes-tab') loadStudentPortal();
}

function setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal.active').forEach(m => m.classList.remove('active'));
            document.getElementById('global-search-results').classList.add('hidden');
        }
    });
}

// ================= DATA LOADING ================= //
async function loadAllData() {
    await Promise.all([
        loadStudents(),
        loadActivities(),
        loadDashboard(),
        loadAttendance(),
        loadReports()
    ]);
}

function populateClassDropdowns(classes) {
    allClasses = classes || [];
    const ids = ['student-class-filter', 'sheet-class-filter', 'att-filter-class', 'report-class-filter'];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const prev = el.value || 'All';
        const firstLabel = id === 'student-class-filter' ? 'All Classes / Sections' : 'All Classes';
        el.innerHTML = `<option value="All">${firstLabel}</option>` +
            allClasses.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
        if (allClasses.includes(prev)) el.value = prev;
    });
}

// ================= DASHBOARD & SVG CHARTS ================= //
async function loadDashboard() {
    try {
        const { ok, data: result } = await apiFetch('/api/reports/dashboard');
        if (!ok || !result.success) return;

        const d = result.data;
        document.getElementById('dash-total-students').textContent = d.totalStudents;
        document.getElementById('dash-conducted-classes').textContent = d.totalClassesConducted;
        document.getElementById('dash-total-attendance').textContent = d.totalAttendance;
        document.getElementById('dash-total-activities').textContent = d.totalActivities;
        document.getElementById('dash-overall-percentage').textContent = d.overallPercentage;
        document.getElementById('dash-present-count').textContent = d.totalPresent;
        document.getElementById('dash-absent-count').textContent = d.totalAbsent;
        document.getElementById('dash-defaulter-count').textContent = d.defaulterCount;
        document.getElementById('dash-threshold-label').textContent = `${d.threshold}%`;

        const total = d.totalAttendance;
        const presentPct = total > 0 ? Math.round((d.totalPresent / total) * 100) : 0;
        const absentPct = total > 0 ? (100 - presentPct) : 0;
        document.getElementById('ratio-present-pct').textContent = `${presentPct}%`;
        document.getElementById('ratio-absent-pct').textContent = `${absentPct}%`;
        document.getElementById('ratio-fill-present').style.width = `${presentPct}%`;
        document.getElementById('ratio-fill-absent').style.width = `${absentPct}%`;

        renderTrendChart(d.dailyTrend || [], d.threshold || 75);
        renderClassBreakdown(d.classBreakdown || [], d.threshold || 75);
        renderDefaultersWatchlist(d.defaulters || [], d.threshold || 75);
        renderRecentActivities();
    } catch (err) {
        console.error('Dashboard load error:', err);
    }
}

function renderTrendChart(trend, threshold) {
    const container = document.getElementById('dash-trend-chart');
    if (!trend || trend.length === 0) {
        container.innerHTML = '<p class="empty-state">Mark attendance on one or more dates to visualize the daily attendance trend.</p>';
        return;
    }

    const w = 640;
    const h = 215;
    const padL = 38;
    const padR = 16;
    const padT = 18;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const gridLines = [0, 25, 50, 75, 100].map(val => {
        const y = padT + plotH - (val / 100) * plotH;
        const isThresh = val === 75;
        return `
            <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}"
                  stroke="${isThresh ? '#f59e0b' : '#e2e8f0'}"
                  stroke-dasharray="${isThresh ? '4 4' : 'none'}" stroke-width="1" />
            <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#64748b">${val}%</text>
        `;
    }).join('');

    const slotW = plotW / trend.length;
    const barW = Math.min(34, Math.max(12, slotW * 0.56));

    const bars = trend.map((item, idx) => {
        const cx = padL + slotW * idx + slotW / 2;
        const barH = (item.percentage / 100) * plotH;
        const y = padT + plotH - barH;
        const color = item.percentage >= threshold ? '#1d4ed8' : '#dc2626';
        const shortDate = item.date.slice(5); // MM-DD

        return `
            <g>
                <title>${escapeHtml(item.date)}: ${item.percentage}% (${item.present}/${item.total} Present)</title>
                <rect x="${cx - barW / 2}" y="${y}" width="${barW}" height="${Math.max(barH, 2)}" rx="4" fill="${color}" opacity="0.9"></rect>
                <text x="${cx}" y="${Math.max(y - 5, 12)}" text-anchor="middle" font-size="10" font-weight="600" fill="#334155">${Math.round(item.percentage)}%</text>
                <text x="${cx}" y="${h - 10}" text-anchor="middle" font-size="10" fill="#64748b">${escapeHtml(shortDate)}</text>
            </g>
        `;
    }).join('');

    container.innerHTML = `
        <svg class="trend-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Daily Attendance Trend Chart">
            ${gridLines}
            ${bars}
        </svg>
    `;
}

function renderClassBreakdown(classes, threshold) {
    const container = document.getElementById('dash-class-breakdown');
    if (!classes || classes.length === 0) {
        container.innerHTML = '<p class="empty-state">No class sections registered yet.</p>';
        return;
    }

    container.innerHTML = classes.map(c => {
        const barClass = c.total === 0 ? 'progress-blue' : (c.percentage >= threshold ? 'progress-green' : 'progress-red');
        return `
            <div class="class-bar-item">
                <div class="class-bar-top">
                    <span class="class-bar-name">${escapeHtml(c.classSection)}</span>
                    <span class="class-bar-meta">${c.studentCount} students &bull; <strong>${c.percentage.toFixed(1)}%</strong></span>
                </div>
                <div class="progress-track">
                    <div class="progress-bar-fill ${barClass}" style="width: ${Math.min(c.percentage, 100)}%;"></div>
                </div>
            </div>
        `;
    }).join('');
}

function renderDefaultersWatchlist(defaulters, threshold) {
    const container = document.getElementById('dash-defaulters-list');
    if (!defaulters || defaulters.length === 0) {
        container.innerHTML = `<p class="empty-state">No active students below ${threshold}% threshold.</p>`;
        return;
    }

    container.innerHTML = defaulters.map(s => `
        <div class="recent-item clickable" onclick="openStudentProfile('${s.studentId}')">
            <div>
                <div class="recent-title">${escapeHtml(s.name)} <span class="text-muted">(${escapeHtml(s.rollNo)})</span></div>
                <div class="recent-meta">${escapeHtml(s.classSection)} &bull; ${s.presentCount}/${s.totalConducted} attended${s.guardianPhone ? ' &bull; Guardian: ' + escapeHtml(s.guardianPhone) : ''}</div>
            </div>
            <span class="badge badge-danger tabular-nums">${s.percentage.toFixed(1)}%</span>
        </div>
    `).join('');
}

function renderRecentActivities() {
    const container = document.getElementById('dash-recent-activities');
    if (!container) return;

    if (!allActivities || allActivities.length === 0) {
        container.innerHTML = '<p class="empty-state">No curriculum sessions logged yet.</p>';
        return;
    }

    container.innerHTML = allActivities.slice(0, 5).map(act => {
        const badgeCls = act.status === 'Scheduled' ? 'badge-amber' :
                         act.status === 'Cancelled' ? 'badge-danger' : 'badge-blue';
        return `
            <div class="recent-item">
                <div>
                    <div class="recent-title">${escapeHtml(act.title)}</div>
                    <div class="recent-meta">${escapeHtml(act.category)} &bull; ${escapeHtml(act.date)} &bull; ${escapeHtml(act.classSection || 'All Classes')}</div>
                </div>
                <span class="badge ${badgeCls}">${escapeHtml(act.status || 'Completed')}</span>
            </div>
        `;
    }).join('');
}

function viewLowAttendanceReports() {
    switchTab('reports-tab');
    document.getElementById('report-eligibility-filter').value = 'low';
    applyReportFilters();
}

// ================= STUDENTS DIRECTORY ================= //
async function loadStudents() {
    const search = document.getElementById('student-search-input')?.value.trim() || '';
    const classSection = document.getElementById('student-class-filter')?.value || 'All';
    const status = document.getElementById('student-status-filter')?.value || 'All';

    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (classSection !== 'All') params.set('classSection', classSection);
    if (status !== 'All') params.set('status', status);

    try {
        const url = `/api/students${params.toString() ? '?' + params.toString() : ''}`;
        const { ok, data: result } = await apiFetch(url);
        if (!ok || !result.success) return;

        // Only replace global full list when unfiltered so dropdowns stay complete
        if (!search && classSection === 'All' && status === 'All') {
            allStudents = result.data;
            loadStudentsDropdown();
        }
        populateClassDropdowns(result.classes || []);
        document.getElementById('student-count-badge').textContent = result.data.length;
        renderStudentsTable(result.data);
    } catch (err) {
        console.error('Error loading students:', err);
    }
}

function renderStudentsTable(students) {
    const tbody = document.getElementById('students-table-body');
    if (!students || students.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No students match your current filter.</td></tr>';
        return;
    }

    tbody.innerHTML = students.map(s => {
        const statusBadge = s.status === 'Inactive'
            ? '<span class="badge badge-gray">Inactive</span>'
            : '<span class="badge badge-success">Active</span>';
        const contactStr = [s.phone, s.email].filter(Boolean).map(escapeHtml).join(' &bull; ') || '<span class="text-muted">--</span>';

        return `
            <tr>
                <td class="tabular-nums"><strong>${escapeHtml(s.rollNo)}</strong></td>
                <td>
                    <button type="button" class="student-link-btn" onclick="openStudentProfile('${s._id}')">
                        ${escapeHtml(s.name)}
                    </button>
                </td>
                <td>${escapeHtml(s.classSection)}</td>
                <td>${contactStr}</td>
                <td class="tabular-nums">${s.guardianPhone ? escapeHtml(s.guardianPhone) : '<span class="text-muted">--</span>'}</td>
                <td>${statusBadge}</td>
                <td>
                    <div class="actions-cell">
                        <button class="btn btn-secondary btn-sm" onclick="openStudentProfile('${s._id}')">Profile</button>
                        <button class="btn btn-secondary btn-sm" onclick="openEditStudentModal('${s._id}')">Edit</button>
                        ${(!currentUser || currentUser.role === 'Admin') ? `<button class="btn btn-danger btn-sm" onclick="deleteStudent('${s._id}')">Delete</button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function loadStudentsDropdown() {
    const select = document.getElementById('att-student');
    if (!select) return;
    const activeStudents = allStudents.filter(s => s.status !== 'Inactive');
    select.innerHTML = '<option value="">-- Choose Student --</option>' +
        activeStudents.map(s => `<option value="${s._id}">${escapeHtml(s.rollNo)} - ${escapeHtml(s.name)} (${escapeHtml(s.classSection)})</option>`).join('');
}

function openAddStudentModal() {
    document.getElementById('student-modal-title').textContent = 'Register New Student';
    document.getElementById('st-form-submit').textContent = 'Register Student';
    document.getElementById('st-form-id').value = '';
    document.getElementById('student-modal-form').reset();
    document.getElementById('st-form-status').value = 'Active';
    openModal('student-form-modal');
}

async function openEditStudentModal(id) {
    let student = allStudents.find(s => s._id === id);
    if (!student) {
        const { ok, data } = await apiFetch(`/api/students/${id}`);
        if (ok && data.success) student = data.data;
    }
    if (!student) return;

    document.getElementById('student-modal-title').textContent = 'Edit Student Profile';
    document.getElementById('st-form-submit').textContent = 'Save Changes';
    document.getElementById('st-form-id').value = student._id;
    document.getElementById('st-form-roll').value = student.rollNo;
    document.getElementById('st-form-class').value = student.classSection;
    document.getElementById('st-form-name').value = student.name;
    document.getElementById('st-form-email').value = student.email || '';
    document.getElementById('st-form-phone').value = student.phone || '';
    document.getElementById('st-form-guardian').value = student.guardianPhone || '';
    document.getElementById('st-form-status').value = student.status || 'Active';
    document.getElementById('st-form-password').value = '';
    openModal('student-form-modal');
}

function setupStudentHandlers() {
    const form = document.getElementById('student-modal-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('st-form-id').value;
        const payload = {
            rollNo: document.getElementById('st-form-roll').value.trim(),
            classSection: document.getElementById('st-form-class').value.trim(),
            name: document.getElementById('st-form-name').value.trim(),
            email: document.getElementById('st-form-email').value.trim(),
            phone: document.getElementById('st-form-phone').value.trim(),
            guardianPhone: document.getElementById('st-form-guardian').value.trim(),
            status: document.getElementById('st-form-status').value,
            portalPassword: document.getElementById('st-form-password').value
        };

        const url = id ? `/api/students/${id}` : '/api/students';
        const method = id ? 'PUT' : 'POST';

        try {
            const { ok, data } = await apiFetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (ok && data.success) {
                showToast(data.message, 'success');
                closeModal('student-form-modal');
                await refreshAfterStudentMutation();
            } else {
                showToast(data.message || 'Operation failed', 'error');
            }
        } catch {
            showToast('Failed to save student record', 'error');
        }
    });

    let debounceTimer;
    document.getElementById('student-search-input').addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(loadStudents, 220);
    });
    document.getElementById('student-class-filter').addEventListener('change', loadStudents);
    document.getElementById('student-status-filter').addEventListener('change', loadStudents);

    document.getElementById('csv-file-input').addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
            document.getElementById('csv-paste-area').value = evt.target.result || '';
        };
        reader.readAsText(file);
    });
}

async function refreshAfterStudentMutation() {
    // Reset filters fetch to keep allStudents synced
    const { ok, data } = await apiFetch('/api/students');
    if (ok && data.success) {
        allStudents = data.data;
        populateClassDropdowns(data.classes || []);
        loadStudentsDropdown();
    }
    await Promise.all([loadStudents(), loadDashboard(), loadAttendance(), loadAttendanceSheet(), loadReports()]);
}

async function deleteStudent(id) {
    const student = allStudents.find(s => s._id === id);
    const label = student ? `${student.name} (${student.rollNo})` : 'this student';
    const confirmed = await customConfirm(
        'Delete Student Record',
        `Are you sure you want to delete ${label}? All associated attendance records will also be permanently removed.`,
        'Delete Student'
    );
    if (!confirmed) return;

    try {
        const { ok, data } = await apiFetch(`/api/students/${id}`, { method: 'DELETE' });
        if (ok && data.success) {
            showToast(data.message, 'success');
            await refreshAfterStudentMutation();
        } else {
            showToast(data.message || 'Delete failed', 'error');
        }
    } catch {
        showToast('Error deleting student', 'error');
    }
}

// Bulk CSV Import & Export
function downloadCSVTemplate() {
    const sample = 'rollNo,name,classSection,email,phone,guardianPhone\nCSE2610,Diya Kapoor,B.Tech CSE - 6A,diya@institute.edu,9876543210,9811122334\nCSE2611,Arjun Nair,B.Tech CSE - 6A,arjun@institute.edu,9876543211,9811122335\n';
    triggerCSVDownload(sample, 'Student_Import_Template.csv');
}

function parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            inQuotes = !inQuotes;
        } else if (ch === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += ch;
        }
    }
    result.push(current.trim());
    return result;
}

async function runBulkStudentImport() {
    const raw = document.getElementById('csv-paste-area').value.trim();
    if (!raw) {
        showToast('Please upload or paste CSV student rows first', 'error');
        return;
    }

    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) return;

    const firstRow = parseCSVLine(lines[0]).map(h => h.toLowerCase());
    const hasHeader = firstRow.includes('rollno') || firstRow.includes('name');
    const dataLines = hasHeader ? lines.slice(1) : lines;

    const students = dataLines.map(line => {
        const cols = parseCSVLine(line);
        return {
            rollNo: cols[0] || '',
            name: cols[1] || '',
            classSection: cols[2] || '',
            email: cols[3] || '',
            phone: cols[4] || '',
            guardianPhone: cols[5] || ''
        };
    }).filter(s => s.rollNo || s.name);

    if (students.length === 0) {
        showToast('No valid student rows detected in CSV', 'error');
        return;
    }

    const btn = document.getElementById('btn-run-bulk-import');
    btn.disabled = true;
    btn.textContent = 'Importing...';

    try {
        const { ok, data } = await apiFetch('/api/students/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ students })
        });
        if (ok && data.success) {
            showToast(data.message, 'success');
            document.getElementById('csv-paste-area').value = '';
            document.getElementById('csv-file-input').value = '';
            closeModal('bulk-import-modal');
            await refreshAfterStudentMutation();
        } else {
            showToast(data.message || 'Bulk import failed', 'error');
        }
    } catch {
        showToast('Failed to import CSV roster', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Import Students';
    }
}

function exportStudentsCSV() {
    if (!allStudents.length) {
        showToast('No student records to export', 'error');
        return;
    }
    let csv = 'Roll Number,Full Name,Class/Section,Email,Phone,Guardian Phone,Status\n';
    allStudents.forEach(s => {
        csv += [s.rollNo, s.name, s.classSection, s.email || '', s.phone || '', s.guardianPhone || '', s.status || 'Active']
            .map(v => `"${String(v).replace(/"/g, '""')}"`).join(',') + '\n';
    });
    triggerCSVDownload(csv, `Students_Roster_${getLocalDateStr()}.csv`);
    showToast('Student roster exported as CSV', 'success');
}

// Student Profile Modal
async function openStudentProfile(id) {
    document.getElementById('prof-name').textContent = 'Loading Student Profile...';
    document.getElementById('prof-subtitle').textContent = '';
    document.getElementById('prof-body').innerHTML = '<p class="empty-state">Fetching attendance history...</p>';
    openModal('student-profile-modal');

    try {
        const { ok, data } = await apiFetch(`/api/students/${id}/profile`);
        if (!ok || !data.success) {
            document.getElementById('prof-body').innerHTML = '<p class="empty-state">Unable to load student profile.</p>';
            return;
        }

        const { student, stats, history } = data.data;
        document.getElementById('prof-name').textContent = `${student.name} (${student.rollNo})`;
        document.getElementById('prof-subtitle').textContent = `${student.classSection} • Status: ${student.status || 'Active'}`;

        const badge = stats.totalConducted === 0
            ? '<span class="badge badge-gray">No Classes Yet</span>'
            : (stats.eligible ? '<span class="badge badge-success">Eligible</span>' : `<span class="badge badge-danger">Below ${stats.threshold}%</span>`);

        const historyRows = history.length === 0
            ? '<tr><td colspan="3" class="empty-state">No attendance entries logged for this student yet.</td></tr>'
            : history.map(h => `
                <tr>
                    <td class="tabular-nums">${escapeHtml(h.date)}</td>
                    <td>${h.status === 'Present' ? '<span class="badge badge-success">Present</span>' : '<span class="badge badge-danger">Absent</span>'}</td>
                    <td>${h.remarks ? escapeHtml(h.remarks) : '<span class="text-muted">--</span>'}</td>
                </tr>
            `).join('');

        document.getElementById('prof-body').innerHTML = `
            <div class="profile-meta-grid">
                <div><small class="text-muted">Email</small><div>${escapeHtml(student.email || '--')}</div></div>
                <div><small class="text-muted">Student Phone</small><div class="tabular-nums">${escapeHtml(student.phone || '--')}</div></div>
                <div><small class="text-muted">Guardian Phone</small><div class="tabular-nums">${escapeHtml(student.guardianPhone || '--')}</div></div>
            </div>

            <div class="profile-stats-row">
                <div class="profile-stat-box"><small>Conducted</small><strong>${stats.totalConducted}</strong></div>
                <div class="profile-stat-box"><small>Present</small><strong class="text-green">${stats.presentCount}</strong></div>
                <div class="profile-stat-box"><small>Absent</small><strong class="text-red">${stats.absentCount}</strong></div>
                <div class="profile-stat-box"><small>Attendance</small><strong>${stats.percentage.toFixed(1)}%</strong> <div style="margin-top:4px;">${badge}</div></div>
            </div>

            <h4 style="font-size:0.9rem; margin: 0.75rem 0 0.5rem;">Attendance Timeline (${history.length} records)</h4>
            <div class="table-responsive" style="max-height: 250px;">
                <table class="data-table">
                    <thead><tr><th>Date</th><th>Status</th><th>Remarks</th></tr></thead>
                    <tbody>${historyRows}</tbody>
                </table>
            </div>
        `;
    } catch {
        document.getElementById('prof-body').innerHTML = '<p class="empty-state">Error loading profile.</p>';
    }
}

// ================= GLOBAL TOPBAR SEARCH ================= //
function setupGlobalSearch() {
    const input = document.getElementById('global-student-search');
    const dropdown = document.getElementById('global-search-results');

    input.addEventListener('input', () => {
        const term = input.value.trim().toLowerCase();
        if (!term) {
            dropdown.classList.add('hidden');
            return;
        }
        const matches = allStudents.filter(s =>
            s.name.toLowerCase().includes(term) ||
            s.rollNo.toLowerCase().includes(term) ||
            s.classSection.toLowerCase().includes(term)
        ).slice(0, 7);

        if (matches.length === 0) {
            dropdown.innerHTML = '<div class="search-result-item text-muted">No matching students</div>';
        } else {
            dropdown.innerHTML = matches.map(s => `
                <div class="search-result-item" onclick="selectGlobalStudent('${s._id}')">
                    <div><strong>${escapeHtml(s.name)}</strong> <span class="text-muted">(${escapeHtml(s.rollNo)})</span></div>
                    <span class="badge badge-blue">${escapeHtml(s.classSection)}</span>
                </div>
            `).join('');
        }
        dropdown.classList.remove('hidden');
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.global-search-wrap')) {
            dropdown.classList.add('hidden');
        }
    });
}

function selectGlobalStudent(id) {
    document.getElementById('global-search-results').classList.add('hidden');
    document.getElementById('global-student-search').value = '';
    openStudentProfile(id);
}

// ================= ATTENDANCE MODULE ================= //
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

async function loadAttendanceSheet() {
    const selectedDate = document.getElementById('sheet-date')?.value;
    const selectedClass = document.getElementById('sheet-class-filter')?.value || 'All';
    const tbody = document.getElementById('sheet-table-body');
    if (!tbody || !selectedDate) return;

    let sheetStudents = allStudents.filter(s => s.status !== 'Inactive');
    if (selectedClass !== 'All') {
        sheetStudents = sheetStudents.filter(s => s.classSection === selectedClass);
    }

    if (sheetStudents.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No active students found in this class selection.</td></tr>';
        document.getElementById('sheet-live-stats').textContent = '0 students listed';
        return;
    }

    try {
        const { ok, data: result } = await apiFetch(`/api/attendance?date=${encodeURIComponent(selectedDate)}`);
        const existingMap = {};
        if (ok && result.success) {
            result.data.forEach(rec => {
                if (rec.student) existingMap[rec.student._id] = rec;
            });
        }

        tbody.innerHTML = sheetStudents.map(s => {
            const existing = existingMap[s._id];
            const isPresent = existing ? existing.status === 'Present' : true;
            const remarks = existing ? (existing.remarks || '') : '';

            return `
                <tr data-student-id="${s._id}">
                    <td class="tabular-nums"><strong>${escapeHtml(s.rollNo)}</strong></td>
                    <td>${escapeHtml(s.name)}</td>
                    <td>${escapeHtml(s.classSection)}</td>
                    <td>
                        <div class="radio-group" style="max-width: 240px; margin: 0 auto;">
                            <label class="radio-card radio-present" style="padding: 0.35rem 0.6rem; font-size: 0.8rem;">
                                <input type="radio" name="sheet-status-${s._id}" value="Present" ${isPresent ? 'checked' : ''} onchange="updateSheetLiveSummary()">
                                <span>Present</span>
                            </label>
                            <label class="radio-card radio-absent" style="padding: 0.35rem 0.6rem; font-size: 0.8rem;">
                                <input type="radio" name="sheet-status-${s._id}" value="Absent" ${!isPresent ? 'checked' : ''} onchange="updateSheetLiveSummary()">
                                <span>Absent</span>
                            </label>
                        </div>
                    </td>
                    <td>
                        <input type="text" class="sheet-remarks-input" placeholder="Remarks..." value="${escapeHtml(remarks)}" style="padding: 0.35rem 0.6rem; font-size: 0.82rem;">
                    </td>
                </tr>
            `;
        }).join('');

        updateSheetLiveSummary(Object.keys(existingMap).length > 0);
    } catch (err) {
        console.error('Error loading attendance sheet:', err);
    }
}

function updateSheetLiveSummary(hasSavedRecords = null) {
    const rows = document.querySelectorAll('#sheet-table-body tr[data-student-id]');
    let present = 0;
    let absent = 0;
    rows.forEach(row => {
        const sid = row.getAttribute('data-student-id');
        const val = row.querySelector(`input[name="sheet-status-${sid}"]:checked`)?.value;
        if (val === 'Absent') absent++;
        else present++;
    });
    const note = hasSavedRecords === true ? ' • Existing records loaded' : '';
    document.getElementById('sheet-live-stats').innerHTML =
        `<strong class="text-green">${present} Present</strong> &bull; <strong class="text-red">${absent} Absent</strong> (${rows.length} students)${note}`;
}

function markAllSheet(status) {
    document.querySelectorAll('#sheet-table-body tr[data-student-id]').forEach(row => {
        const sid = row.getAttribute('data-student-id');
        const radio = row.querySelector(`input[name="sheet-status-${sid}"][value="${status}"]`);
        if (radio) radio.checked = true;
    });
    updateSheetLiveSummary();
}

async function saveAttendanceSheet() {
    const date = document.getElementById('sheet-date').value;
    if (!date) {
        showToast('Please select an attendance date', 'error');
        return;
    }

    const rows = document.querySelectorAll('#sheet-table-body tr[data-student-id]');
    if (rows.length === 0) {
        showToast('No students listed to save', 'error');
        return;
    }

    const records = Array.from(rows).map(row => {
        const studentId = row.getAttribute('data-student-id');
        const status = row.querySelector(`input[name="sheet-status-${studentId}"]:checked`)?.value || 'Present';
        const remarks = row.querySelector('.sheet-remarks-input')?.value || '';
        return { student: studentId, status, remarks };
    });

    const btn = document.getElementById('btn-save-sheet');
    btn.disabled = true;
    btn.textContent = 'Saving...';

    try {
        const { ok, data } = await apiFetch('/api/attendance/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ date, records })
        });
        if (ok && data.success) {
            showToast(data.message, 'success');
            await Promise.all([loadAttendance(), loadDashboard(), loadReports()]);
        } else {
            showToast(data.message || 'Save failed', 'error');
        }
    } catch {
        showToast('Failed to save attendance sheet', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Save Sheet';
    }
}

async function loadAttendance() {
    const date = document.getElementById('att-filter-date')?.value || '';
    const classSection = document.getElementById('att-filter-class')?.value || 'All';
    const status = document.getElementById('att-filter-status')?.value || 'All';

    const params = new URLSearchParams();
    if (date) params.set('date', date);
    if (classSection !== 'All') params.set('classSection', classSection);
    if (status !== 'All') params.set('status', status);

    try {
        const url = `/api/attendance${params.toString() ? '?' + params.toString() : ''}`;
        const { ok, data: result } = await apiFetch(url);
        if (!ok || !result.success) return;

        allAttendance = result.data;
        document.getElementById('att-log-count').textContent = allAttendance.length;
        renderAttendanceTable(allAttendance);
    } catch (err) {
        console.error('Error loading attendance:', err);
    }
}

function renderAttendanceTable(records) {
    const tbody = document.getElementById('attendance-table-body');
    if (!records || records.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No attendance records match your filters.</td></tr>';
        return;
    }

    tbody.innerHTML = records.map(r => {
        const studentName = r.student ? escapeHtml(r.student.name) : '<em class="text-muted">Deleted Student</em>';
        const studentRoll = r.student ? escapeHtml(r.student.rollNo) : '--';
        const studentClass = r.student ? escapeHtml(r.student.classSection) : '--';
        const badge = r.status === 'Present'
            ? '<span class="badge badge-success">Present</span>'
            : '<span class="badge badge-danger">Absent</span>';

        return `
            <tr>
                <td class="tabular-nums">${escapeHtml(r.date)}</td>
                <td class="tabular-nums"><strong>${studentRoll}</strong></td>
                <td>${studentName}</td>
                <td>${studentClass}</td>
                <td>${badge}</td>
                <td>${r.remarks ? escapeHtml(r.remarks) : '<span class="text-muted">--</span>'}</td>
                <td>
                    <div class="actions-cell">
                        <button class="btn btn-secondary btn-sm" onclick="openEditAttendanceModal('${r._id}')">Edit</button>
                        <button class="btn btn-danger btn-sm" onclick="deleteAttendance('${r._id}')">Delete</button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function openEditAttendanceModal(id) {
    const rec = allAttendance.find(r => r._id === id);
    if (!rec) return;

    const studentLabel = rec.student ? `${rec.student.name} (${rec.student.rollNo})` : 'Student';
    document.getElementById('edit-att-id').value = rec._id;
    document.getElementById('edit-att-info').textContent = `Student: ${studentLabel} | Date: ${rec.date}`;
    const radio = document.querySelector(`input[name="edit-att-status"][value="${rec.status}"]`);
    if (radio) radio.checked = true;
    document.getElementById('edit-att-remarks').value = rec.remarks || '';
    openModal('edit-attendance-modal');
}

function setupAttendanceHandlers() {
    document.getElementById('mark-attendance-form').addEventListener('submit', async (e) => {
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
            const { ok, data } = await apiFetch('/api/attendance', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ student, date, status, remarks })
            });
            if (ok && data.success) {
                showToast(data.message, 'success');
                document.getElementById('att-remarks').value = '';
                await Promise.all([loadAttendance(), loadDashboard(), loadReports(), loadAttendanceSheet()]);
            } else {
                showToast(data.message || 'Failed to record attendance', 'error');
            }
        } catch {
            showToast('Failed to record attendance', 'error');
        }
    });

    document.getElementById('edit-attendance-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-att-id').value;
        const status = document.querySelector('input[name="edit-att-status"]:checked').value;
        const remarks = document.getElementById('edit-att-remarks').value.trim();

        try {
            const { ok, data } = await apiFetch(`/api/attendance/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status, remarks })
            });
            if (ok && data.success) {
                showToast(data.message, 'success');
                closeModal('edit-attendance-modal');
                await Promise.all([loadAttendance(), loadDashboard(), loadReports(), loadAttendanceSheet()]);
            } else {
                showToast(data.message || 'Update failed', 'error');
            }
        } catch {
            showToast('Failed to update attendance', 'error');
        }
    });

    document.getElementById('sheet-date').addEventListener('change', loadAttendanceSheet);
    document.getElementById('sheet-class-filter').addEventListener('change', loadAttendanceSheet);
    document.getElementById('att-filter-date').addEventListener('change', loadAttendance);
    document.getElementById('att-filter-class').addEventListener('change', loadAttendance);
    document.getElementById('att-filter-status').addEventListener('change', loadAttendance);
    document.getElementById('btn-clear-att-filter').addEventListener('click', () => {
        document.getElementById('att-filter-date').value = '';
        document.getElementById('att-filter-class').value = 'All';
        document.getElementById('att-filter-status').value = 'All';
        loadAttendance();
    });
}

async function deleteAttendance(id) {
    const confirmed = await customConfirm(
        'Delete Attendance Entry',
        'Are you sure you want to remove this attendance record? Student attendance percentages will update automatically.',
        'Delete Entry'
    );
    if (!confirmed) return;

    try {
        const { ok, data } = await apiFetch(`/api/attendance/${id}`, { method: 'DELETE' });
        if (ok && data.success) {
            showToast(data.message, 'success');
            await Promise.all([loadAttendance(), loadDashboard(), loadReports(), loadAttendanceSheet()]);
        } else {
            showToast(data.message || 'Delete failed', 'error');
        }
    } catch {
        showToast('Error deleting attendance', 'error');
    }
}

// ================= CURRICULUM ACTIVITIES ================= //
async function loadActivities() {
    try {
        const { ok, data: result } = await apiFetch('/api/activities');
        if (!ok || !result.success) return;

        allActivities = result.data;
        document.getElementById('activity-count-badge').textContent = allActivities.length;
        applyActivityFilter();
        renderRecentActivities();
    } catch (err) {
        console.error('Error loading activities:', err);
    }
}

function filterActivitiesByCategory(category) {
    currentCategoryFilter = category;
    document.querySelectorAll('.category-chips .chip').forEach(chip => {
        chip.classList.toggle('active', chip.getAttribute('data-cat') === category);
    });
    applyActivityFilter();
}

function applyActivityFilter() {
    const statusFilter = document.getElementById('act-status-filter')?.value || 'All';
    let filtered = allActivities;
    if (currentCategoryFilter !== 'All') {
        filtered = filtered.filter(a => a.category === currentCategoryFilter);
    }
    if (statusFilter !== 'All') {
        filtered = filtered.filter(a => (a.status || 'Completed') === statusFilter);
    }
    renderActivitiesTable(filtered);
}

function renderActivitiesTable(activities) {
    const tbody = document.getElementById('activities-table-body');
    if (!activities || activities.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No curriculum sessions found for this filter.</td></tr>';
        return;
    }

    tbody.innerHTML = activities.map(act => {
        const catBadge = act.category === 'Lecture' ? 'badge-blue' :
                         act.category === 'Lab Session' ? 'badge-success' :
                         act.category === 'Assessment' ? 'badge-amber' : 'badge-purple';
        const statusCls = act.status === 'Scheduled' ? 'badge-amber' :
                          act.status === 'Cancelled' ? 'badge-danger' : 'badge-success';

        return `
            <tr>
                <td class="tabular-nums">${escapeHtml(act.date)}</td>
                <td>
                    <strong>${escapeHtml(act.title)}</strong>
                    <div class="recent-meta">${escapeHtml(act.description)}</div>
                </td>
                <td><span class="badge ${catBadge}">${escapeHtml(act.category)}</span></td>
                <td>${escapeHtml(act.classSection || 'All Classes')}</td>
                <td>
                    <div>${escapeHtml(act.instructor || '--')}</div>
                    <small class="text-muted">${escapeHtml(act.duration || '1 Hr')}</small>
                </td>
                <td><span class="badge ${statusCls}">${escapeHtml(act.status || 'Completed')}</span></td>
                <td>
                    <div class="actions-cell">
                        <button class="btn btn-secondary btn-sm" onclick="openEditActivityModal('${act._id}')">Edit</button>
                        <button class="btn btn-danger btn-sm" onclick="deleteActivity('${act._id}')">Delete</button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function openAddActivityModal() {
    document.getElementById('act-modal-title').textContent = 'Log Curriculum Activity';
    document.getElementById('act-form-submit').textContent = 'Save Activity';
    document.getElementById('act-form-id').value = '';
    document.getElementById('activity-modal-form').reset();
    document.getElementById('act-form-date').value = getLocalDateStr();
    document.getElementById('act-form-duration').value = '1 Hr';
    document.getElementById('act-form-status').value = 'Completed';
    openModal('activity-form-modal');
}

function openEditActivityModal(id) {
    const act = allActivities.find(a => a._id === id);
    if (!act) return;

    document.getElementById('act-modal-title').textContent = 'Edit Curriculum Activity';
    document.getElementById('act-form-submit').textContent = 'Save Changes';
    document.getElementById('act-form-id').value = act._id;
    document.getElementById('act-form-title').value = act.title;
    document.getElementById('act-form-category').value = act.category;
    document.getElementById('act-form-date').value = act.date;
    document.getElementById('act-form-class').value = act.classSection || '';
    document.getElementById('act-form-instructor').value = act.instructor || '';
    document.getElementById('act-form-duration').value = act.duration || '1 Hr';
    document.getElementById('act-form-status').value = act.status || 'Completed';
    document.getElementById('act-form-description').value = act.description;
    openModal('activity-form-modal');
}

function setupActivityHandlers() {
    document.getElementById('activity-modal-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('act-form-id').value;
        const payload = {
            title: document.getElementById('act-form-title').value.trim(),
            category: document.getElementById('act-form-category').value,
            date: document.getElementById('act-form-date').value,
            classSection: document.getElementById('act-form-class').value.trim() || 'All Classes',
            instructor: document.getElementById('act-form-instructor').value.trim(),
            duration: document.getElementById('act-form-duration').value.trim() || '1 Hr',
            status: document.getElementById('act-form-status').value,
            description: document.getElementById('act-form-description').value.trim()
        };

        const url = id ? `/api/activities/${id}` : '/api/activities';
        const method = id ? 'PUT' : 'POST';

        try {
            const { ok, data } = await apiFetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (ok && data.success) {
                showToast(data.message, 'success');
                closeModal('activity-form-modal');
                await Promise.all([loadActivities(), loadDashboard()]);
            } else {
                showToast(data.message || 'Failed to save activity', 'error');
            }
        } catch {
            showToast('Failed to save curriculum activity', 'error');
        }
    });

    document.getElementById('act-status-filter').addEventListener('change', applyActivityFilter);
}

async function deleteActivity(id) {
    const act = allActivities.find(a => a._id === id);
    const confirmed = await customConfirm(
        'Delete Curriculum Activity',
        `Are you sure you want to delete "${act ? act.title : 'this activity'}"?`,
        'Delete Activity'
    );
    if (!confirmed) return;

    try {
        const { ok, data } = await apiFetch(`/api/activities/${id}`, { method: 'DELETE' });
        if (ok && data.success) {
            showToast(data.message, 'success');
            await Promise.all([loadActivities(), loadDashboard()]);
        } else {
            showToast(data.message || 'Delete failed', 'error');
        }
    } catch {
        showToast('Error deleting activity', 'error');
    }
}

// ================= ATTENDANCE REPORTS ================= //
async function loadReports() {
    try {
        const { ok, data: result } = await apiFetch('/api/reports/student-summary');
        if (!ok || !result.success) return;

        allReports = result.data || [];
        if (result.threshold) {
            currentSettings.attendanceThreshold = result.threshold;
            document.getElementById('report-threshold-text').textContent = `${result.threshold}%`;
        }
        applyReportFilters();
    } catch (err) {
        console.error('Error loading reports:', err);
    }
}

function setupReportHandlers() {
    document.getElementById('report-search-input').addEventListener('input', applyReportFilters);
    document.getElementById('report-class-filter').addEventListener('change', applyReportFilters);
    document.getElementById('report-eligibility-filter').addEventListener('change', applyReportFilters);
    document.getElementById('report-sort-select').addEventListener('change', applyReportFilters);
}

function getFilteredReports() {
    const term = document.getElementById('report-search-input').value.trim().toLowerCase();
    const cls = document.getElementById('report-class-filter').value;
    const elig = document.getElementById('report-eligibility-filter').value;
    const sortBy = document.getElementById('report-sort-select').value;
    const threshold = currentSettings.attendanceThreshold || 75;

    let list = allReports.slice();

    if (cls !== 'All') {
        list = list.filter(r => r.classSection === cls);
    }
    if (elig === 'satisfactory') {
        list = list.filter(r => r.totalConducted > 0 && r.percentage >= threshold);
    } else if (elig === 'low') {
        list = list.filter(r => r.totalConducted > 0 && r.percentage < threshold);
    }
    if (term) {
        list = list.filter(r =>
            r.name.toLowerCase().includes(term) ||
            r.rollNo.toLowerCase().includes(term) ||
            r.classSection.toLowerCase().includes(term) ||
            r.status.toLowerCase().includes(term)
        );
    }

    if (sortBy === 'pct-asc') list.sort((a, b) => a.percentage - b.percentage);
    else if (sortBy === 'pct-desc') list.sort((a, b) => b.percentage - a.percentage);
    else list.sort((a, b) => a.rollNo.localeCompare(b.rollNo));

    return list;
}

function applyReportFilters() {
    const filtered = getFilteredReports();
    renderReportsTable(filtered);
}

function renderReportsTable(reportData) {
    const tbody = document.getElementById('reports-table-body');
    const threshold = currentSettings.attendanceThreshold || 75;

    let eligibleCount = 0;
    let shortageCount = 0;
    let sumPresent = 0;
    let sumConducted = 0;

    reportData.forEach(item => {
        if (item.totalConducted > 0) {
            if (item.percentage >= threshold) eligibleCount++;
            else shortageCount++;
            sumPresent += item.presentCount;
            sumConducted += item.totalConducted;
        }
    });

    const avgPct = sumConducted > 0 ? ((sumPresent / sumConducted) * 100).toFixed(2) : '0.00';
    document.getElementById('rep-count').textContent = reportData.length;
    document.getElementById('rep-eligible').textContent = eligibleCount;
    document.getElementById('rep-shortage').textContent = shortageCount;
    document.getElementById('rep-avg').textContent = `${avgPct}%`;

    if (!reportData || reportData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty-state">No student records match the selected criteria.</td></tr>';
        return;
    }

    tbody.innerHTML = reportData.map(item => {
        const noData = item.totalConducted === 0;
        const isEligible = !noData && item.percentage >= threshold;
        const badge = noData
            ? '<span class="badge badge-gray">No Classes</span>'
            : (isEligible
                ? '<span class="badge badge-success">Satisfactory</span>'
                : `<span class="badge badge-danger">Shortage (&lt;${threshold}%)</span>`);
        const barColor = noData ? 'progress-blue' : (isEligible ? 'progress-green' : 'progress-red');

        return `
            <tr class="clickable-row" onclick="openStudentProfile('${item.studentId}')">
                <td class="tabular-nums"><strong>${escapeHtml(item.rollNo)}</strong></td>
                <td><span class="student-link-btn">${escapeHtml(item.name)}</span></td>
                <td>${escapeHtml(item.classSection)}</td>
                <td class="tabular-nums" style="text-align: center;">${item.totalConducted}</td>
                <td class="tabular-nums text-green" style="text-align: center;"><strong>${item.presentCount}</strong></td>
                <td class="tabular-nums text-red" style="text-align: center;"><strong>${item.absentCount}</strong></td>
                <td>
                    <div class="progress-table-cell">
                        <div class="progress-track">
                            <div class="progress-bar-fill ${barColor}" style="width: ${Math.min(item.percentage, 100)}%;"></div>
                        </div>
                        <span class="tabular-nums" style="font-weight: 700; min-width: 52px;">${item.percentage.toFixed(2)}%</span>
                    </div>
                </td>
                <td>${badge}</td>
            </tr>
        `;
    }).join('');
}

function exportReportsCSV() {
    const list = getFilteredReports();
    if (!list || list.length === 0) {
        showToast('No report data available to export', 'error');
        return;
    }

    let csv = 'Roll Number,Student Name,Class,Conducted Classes,Present Classes,Absent Classes,Attendance Percentage,Eligibility Status\n';
    list.forEach(item => {
        csv += [
            item.rollNo,
            item.name,
            item.classSection,
            item.totalConducted,
            item.presentCount,
            item.absentCount,
            `${item.percentage.toFixed(2)}%`,
            item.status
        ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(',') + '\n';
    });

    triggerCSVDownload(csv, `Attendance_Report_${getLocalDateStr()}.csv`);
    showToast('Official attendance report exported as CSV', 'success');
}

function triggerCSVDownload(csvContent, filename) {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function printReport() {
    document.getElementById('print-generated-date').textContent =
        `Generated: ${new Date().toLocaleString()}`;
    window.print();
}

// ================= INSTITUTE SETTINGS & ADMIN ================= //
async function loadSettingsTab() {
    try {
        const { ok, data } = await apiFetch('/api/settings');
        if (ok && data.success) {
            const s = data.data;
            applyInstituteBranding(s);
            document.getElementById('set-institute-name').value = s.instituteName || '';
            document.getElementById('set-department-name').value = s.departmentName || '';
            document.getElementById('set-academic-session').value = s.academicSession || '';
            document.getElementById('set-threshold').value = s.attendanceThreshold || 75;
            document.getElementById('set-signatory').value = s.signatoryTitle || '';
            document.getElementById('set-require-auth').checked = Boolean(s.requireAuth);
        }
    } catch (err) {
        console.error('Settings load error:', err);
    }

    await loadFacultyUsers();
}

async function loadFacultyUsers() {
    const panel = document.getElementById('admin-users-panel');
    const container = document.getElementById('users-list');
    if (currentUser && currentUser.role !== 'Admin') {
        panel.classList.add('hidden');
        return;
    }
    panel.classList.remove('hidden');

    try {
        const { ok, data } = await apiFetch('/api/auth/users');
        if (!ok || !data.success) {
            container.innerHTML = '<p class="empty-state">Sign in as Admin to manage faculty accounts.</p>';
            return;
        }
        const users = data.data || [];
        container.innerHTML = users.map(u => `
            <div class="recent-item">
                <div>
                    <div class="recent-title">${escapeHtml(u.fullName)} <span class="text-muted">(@${escapeHtml(u.username)})</span></div>
                    <div class="recent-meta">${escapeHtml(u.role)} &bull; ${escapeHtml(u.designation || 'Faculty')}</div>
                </div>
                <div class="actions-cell">
                    <span class="badge ${u.role === 'Admin' ? 'badge-purple' : 'badge-blue'}">${escapeHtml(u.role)}</span>
                    ${currentUser && currentUser.id === u._id ? '' : `<button class="btn btn-danger btn-sm" onclick="deleteFacultyUser('${u._id}', '${escapeHtml(u.username)}')">Remove</button>`}
                </div>
            </div>
        `).join('');
    } catch {
        container.innerHTML = '<p class="empty-state">Could not load accounts.</p>';
    }
}

function setupSettingsHandlers() {
    document.getElementById('settings-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            instituteName: document.getElementById('set-institute-name').value.trim(),
            departmentName: document.getElementById('set-department-name').value.trim(),
            academicSession: document.getElementById('set-academic-session').value.trim(),
            attendanceThreshold: Number(document.getElementById('set-threshold').value),
            signatoryTitle: document.getElementById('set-signatory').value.trim(),
            requireAuth: document.getElementById('set-require-auth').checked
        };

        try {
            const { ok, data } = await apiFetch('/api/settings', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (ok && data.success) {
                applyInstituteBranding(data.data);
                showToast(data.message, 'success');
                await Promise.all([loadDashboard(), loadReports()]);
            } else {
                showToast(data.message || 'Failed to update settings', 'error');
            }
        } catch {
            showToast('Failed to save institute settings', 'error');
        }
    });

    document.getElementById('change-password-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const currentPassword = document.getElementById('pw-current').value;
        const newPassword = document.getElementById('pw-new').value;

        try {
            const { ok, data } = await apiFetch('/api/auth/change-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ currentPassword, newPassword })
            });
            if (ok && data.success) {
                showToast(data.message, 'success');
                e.target.reset();
                document.getElementById('default-pw-alert').classList.add('hidden');
            } else {
                showToast(data.message || 'Failed to change password', 'error');
            }
        } catch {
            showToast('Failed to update password', 'error');
        }
    });

    document.getElementById('self-password-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const currentPassword = document.getElementById('self-pw-current').value;
        const newPassword = document.getElementById('self-pw-new').value;

        try {
            const { ok, data } = await apiFetch('/api/auth/change-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ currentPassword, newPassword })
            });
            if (ok && data.success) {
                showToast(data.message, 'success');
                e.target.reset();
            } else {
                showToast(data.message || 'Failed to update password', 'error');
            }
        } catch {
            showToast('Failed to update password', 'error');
        }
    });

    document.getElementById('add-user-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            username: document.getElementById('new-user-username').value.trim(),
            role: document.getElementById('new-user-role').value,
            fullName: document.getElementById('new-user-fullname').value.trim(),
            designation: document.getElementById('new-user-designation').value.trim(),
            password: document.getElementById('new-user-password').value
        };

        try {
            const { ok, data } = await apiFetch('/api/auth/users', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (ok && data.success) {
                showToast(data.message, 'success');
                e.target.reset();
                closeModal('add-user-modal');
                await loadFacultyUsers();
            } else {
                showToast(data.message || 'Failed to create account', 'error');
            }
        } catch {
            showToast('Error creating faculty account', 'error');
        }
    });

    document.getElementById('reset-data-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const confirmVal = document.getElementById('reset-confirm-input').value.trim();
        try {
            const { ok, data } = await apiFetch('/api/settings/reset-data', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ confirm: confirmVal })
            });
            if (ok && data.success) {
                showToast(data.message, 'success');
                e.target.reset();
                closeModal('reset-data-modal');
                await loadAllData();
            } else {
                showToast(data.message || 'Reset failed', 'error');
            }
        } catch {
            showToast('Failed to reset operational data', 'error');
        }
    });
}

async function deleteFacultyUser(id, username) {
    const confirmed = await customConfirm(
        'Remove Faculty Account',
        `Remove portal access for "@${username}"?`,
        'Remove Account'
    );
    if (!confirmed) return;

    try {
        const { ok, data } = await apiFetch(`/api/auth/users/${id}`, { method: 'DELETE' });
        if (ok && data.success) {
            showToast(data.message, 'success');
            await loadFacultyUsers();
        } else {
            showToast(data.message || 'Delete failed', 'error');
        }
    } catch {
        showToast('Failed to remove account', 'error');
    }
}

async function downloadBackupJSON() {
    try {
        const { ok, data } = await apiFetch('/api/settings/backup');
        if (!ok || !data.success) {
            showToast('Backup export failed', 'error');
            return;
        }
        const blob = new Blob([JSON.stringify(data.data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Institute_Backup_${getLocalDateStr()}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        showToast('Full database JSON backup downloaded', 'success');
    } catch {
        showToast('Error generating backup', 'error');
    }
}

// ================= STUDENT PORTAL (READ-ONLY) ================= //
async function loadStudentPortal() {
    try {
        const { ok, data: result } = await apiFetch('/api/student-portal/overview');
        if (!ok || !result.success) {
            showToast(result.message || 'Unable to load student portal', 'error');
            return;
        }

        const { student, stats, attendance, classes } = result.data;
        document.getElementById('sp-welcome-heading').textContent = `Welcome, ${student.name}`;
        document.getElementById('sp-student-meta').textContent =
            `Roll No: ${student.rollNo} • Batch: ${student.classSection}`;
        document.getElementById('sp-classes-subtitle').textContent =
            `Lectures, lab sessions, and workshops scheduled for ${student.classSection}`;

        document.getElementById('sp-conducted').textContent = stats.totalConducted;
        document.getElementById('sp-present').textContent = stats.presentCount;
        document.getElementById('sp-absent').textContent = stats.absentCount;
        document.getElementById('sp-percentage').textContent = `${stats.percentage.toFixed(2)}%`;

        const eligEl = document.getElementById('sp-eligibility-badge');
        if (stats.totalConducted === 0) {
            eligEl.innerHTML = `<span class="badge badge-gray">No Classes Yet</span> (Policy: ${stats.threshold}%)`;
        } else if (stats.eligible) {
            eligEl.innerHTML = `<span class="badge badge-success">Eligible</span> (Min ${stats.threshold}%)`;
        } else {
            eligEl.innerHTML = `<span class="badge badge-danger">Shortage (&lt;${stats.threshold}%)</span>`;
        }

        const attBody = document.getElementById('sp-attendance-body');
        if (!attendance || attendance.length === 0) {
            attBody.innerHTML = '<tr><td colspan="3" class="empty-state">No attendance entries recorded yet.</td></tr>';
        } else {
            attBody.innerHTML = attendance.map(r => `
                <tr>
                    <td class="tabular-nums">${escapeHtml(r.date)}</td>
                    <td>${r.status === 'Present'
                        ? '<span class="badge badge-success">Present</span>'
                        : '<span class="badge badge-danger">Absent</span>'}</td>
                    <td>${r.remarks ? escapeHtml(r.remarks) : '<span class="text-muted">--</span>'}</td>
                </tr>
            `).join('');
        }

        const clsBody = document.getElementById('sp-classes-body');
        if (!classes || classes.length === 0) {
            clsBody.innerHTML = '<tr><td colspan="6" class="empty-state">No classes or curriculum sessions scheduled for your batch yet.</td></tr>';
        } else {
            clsBody.innerHTML = classes.map(act => {
                const catBadge = act.category === 'Lecture' ? 'badge-blue' :
                                 act.category === 'Lab Session' ? 'badge-success' :
                                 act.category === 'Assessment' ? 'badge-amber' : 'badge-purple';
                const statusCls = act.status === 'Scheduled' ? 'badge-amber' :
                                  act.status === 'Cancelled' ? 'badge-danger' : 'badge-success';
                return `
                    <tr>
                        <td class="tabular-nums">${escapeHtml(act.date)}</td>
                        <td>
                            <strong>${escapeHtml(act.title)}</strong>
                            <div class="recent-meta">${escapeHtml(act.description)}</div>
                        </td>
                        <td><span class="badge ${catBadge}">${escapeHtml(act.category)}</span></td>
                        <td>${escapeHtml(act.classSection || 'All Classes')}</td>
                        <td>
                            <div>${escapeHtml(act.instructor || '--')}</div>
                            <small class="text-muted">${escapeHtml(act.duration || '1 Hr')}</small>
                        </td>
                        <td><span class="badge ${statusCls}">${escapeHtml(act.status || 'Completed')}</span></td>
                    </tr>
                `;
            }).join('');
        }
    } catch (err) {
        console.error('Student portal error:', err);
    }
}

// ================= MODAL HELPERS ================= //
function openModal(modalId) {
    document.getElementById(modalId)?.classList.add('active');
}

function closeModal(modalId) {
    document.getElementById(modalId)?.classList.remove('active');
}
