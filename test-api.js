// test-api.js
// Automated end-to-end verification for CampusPulse REST APIs

const http = require('http');
const assert = require('assert');
require('dotenv').config();

// Use a dedicated test port and isolated test database so `npm test` never affects live institute data
process.env.PORT = process.env.TEST_PORT || '0';
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/curriculum_attendance_test_db';

let sessionCookie = '';

function request(options, postData = null) {
    return new Promise((resolve, reject) => {
        const headers = { ...(options.headers || {}) };
        if (sessionCookie) {
            headers['Cookie'] = sessionCookie;
        }
        const req = http.request({ ...options, headers }, (res) => {
            const setCookie = res.headers['set-cookie'];
            if (setCookie && setCookie.length > 0) {
                sessionCookie = setCookie[0].split(';')[0];
            }
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, body: JSON.parse(data) });
                } catch {
                    resolve({ status: res.statusCode, body: data });
                }
            });
        });
        req.on('error', reject);
        if (postData) {
            req.write(JSON.stringify(postData));
        }
        req.end();
    });
}

async function runTests() {
    console.log('--- STARTING INSTITUTIONAL REST API TESTS ---');

    const { ready } = require('./server.js');
    const server = await ready;
    const port = server.address().port;
    const jsonHeaders = { 'Content-Type': 'application/json' };
    const createdStudentIds = [];
    let createdActivityId = null;

    try {
        // 1. Health Check
        let res = await request({ hostname: '127.0.0.1', port, path: '/api/health', method: 'GET' });
        assert.strictEqual(res.status, 200, 'Health check should return 200');
        console.log('1. Health Check: PASS');

        // 2. Public Settings Branding
        res = await request({ hostname: '127.0.0.1', port, path: '/api/settings/public', method: 'GET' });
        assert.strictEqual(res.status, 200, 'Public settings should return 200');
        assert.ok(res.body.data.instituteName, 'Institute name should be present');
        console.log('2. Public Institute Branding: PASS');

        // 3. Protected Route Auth Guard Check
        const authStatus = await request({ hostname: '127.0.0.1', port, path: '/api/auth/status', method: 'GET' });
        assert.strictEqual(authStatus.status, 200);
        if (authStatus.body.data.requireAuth) {
            res = await request({ hostname: '127.0.0.1', port, path: '/api/students', method: 'GET' });
            assert.strictEqual(res.status, 401, 'Unauthenticated request should be blocked with 401');
            console.log('3. Auth Gate Protection (401): PASS');
        } else {
            console.log('3. Auth Gate Protection: SKIPPED (requireAuth is false)');
        }

        // 4. Faculty/Admin Login with expectedRole
        res = await request(
            { hostname: '127.0.0.1', port, path: '/api/auth/login', method: 'POST', headers: jsonHeaders },
            { username: 'admin', password: process.env.ADMIN_TEST_PASSWORD || 'admin123', expectedRole: 'Admin' }
        );
        if (authStatus.body.data.requireAuth && res.status !== 200) {
            throw new Error('Login failed for admin user. Set ADMIN_TEST_PASSWORD if you changed the default password.');
        }
        console.log('4. Admin Role Authentication: PASS');

        // 5. Add Student & Duplicate Roll Prevention
        const testRoll1 = `TST${Date.now().toString().slice(-4)}A`;
        const testRoll2 = `TST${Date.now().toString().slice(-4)}B`;
        res = await request(
            { hostname: '127.0.0.1', port, path: '/api/students', method: 'POST', headers: jsonHeaders },
            { name: 'Test Student One', rollNo: testRoll1, classSection: 'Test Batch A', email: 't1@institute.edu', phone: '9000000001' }
        );
        assert.strictEqual(res.status, 201, 'Creating student should return 201');
        createdStudentIds.push(res.body.data._id);

        res = await request(
            { hostname: '127.0.0.1', port, path: '/api/students', method: 'POST', headers: jsonHeaders },
            { name: 'Duplicate Student', rollNo: testRoll1, classSection: 'Test Batch A' }
        );
        assert.strictEqual(res.status, 400, 'Duplicate roll number should return 400');
        console.log('5. Student CRUD & Duplicate Roll Prevention: PASS');

        // 6. Bulk Student Import
        res = await request(
            { hostname: '127.0.0.1', port, path: '/api/students/bulk', method: 'POST', headers: jsonHeaders },
            {
                students: [
                    { name: 'Test Student Two', rollNo: testRoll2, classSection: 'Test Batch A' },
                    { name: 'Duplicate In Bulk', rollNo: testRoll1, classSection: 'Test Batch A' }
                ]
            }
        );
        assert.strictEqual(res.status, 201);
        assert.strictEqual(res.body.data.insertedCount, 1);
        assert.strictEqual(res.body.data.skippedCount, 1);
        const listRes = await request({ hostname: '127.0.0.1', port, path: `/api/students?search=${testRoll2}`, method: 'GET' });
        const student2 = listRes.body.data.find(s => s.rollNo === testRoll2);
        if (student2) createdStudentIds.push(student2._id);
        console.log('6. Bulk CSV Student Import: PASS');

        // 7. Attendance Single + Duplicate Prevention + Bulk Sheet
        const testDate = '2026-12-01';
        res = await request(
            { hostname: '127.0.0.1', port, path: '/api/attendance', method: 'POST', headers: jsonHeaders },
            { student: createdStudentIds[0], date: testDate, status: 'Present', remarks: 'API check' }
        );
        assert.strictEqual(res.status, 201);

        res = await request(
            { hostname: '127.0.0.1', port, path: '/api/attendance', method: 'POST', headers: jsonHeaders },
            { student: createdStudentIds[0], date: testDate, status: 'Absent' }
        );
        assert.strictEqual(res.status, 400, 'Duplicate student+date attendance must return 400');

        res = await request(
            { hostname: '127.0.0.1', port, path: '/api/attendance/bulk', method: 'POST', headers: jsonHeaders },
            {
                date: testDate,
                records: [
                    { student: createdStudentIds[0], status: 'Present', remarks: 'Verified' },
                    { student: createdStudentIds[1], status: 'Absent', remarks: 'Informed' }
                ]
            }
        );
        assert.strictEqual(res.status, 200);
        console.log('7. Attendance Single, Duplicate Guard & Bulk Sheet: PASS');

        // 8. Student Profile & Timeline
        res = await request({ hostname: '127.0.0.1', port, path: `/api/students/${createdStudentIds[0]}/profile`, method: 'GET' });
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.body.data.stats.presentCount, 1);
        console.log('8. Student Profile & Timeline: PASS');

        // 9. Curriculum Activity CRUD
        res = await request(
            { hostname: '127.0.0.1', port, path: '/api/activities', method: 'POST', headers: jsonHeaders },
            {
                title: 'API Verification Session',
                category: 'Lecture',
                date: testDate,
                classSection: 'Test Batch A',
                instructor: 'Prof. Test',
                duration: '1 Hr',
                status: 'Completed',
                description: 'Automated test lecture'
            }
        );
        assert.strictEqual(res.status, 201);
        createdActivityId = res.body.data._id;
        console.log('9. Curriculum Activity CRUD: PASS');

        // 10. Dashboard Analytics & Reports
        res = await request({ hostname: '127.0.0.1', port, path: '/api/reports/dashboard', method: 'GET' });
        assert.strictEqual(res.status, 200);
        assert.ok(Array.isArray(res.body.data.dailyTrend));
        assert.ok(Array.isArray(res.body.data.classBreakdown));

        res = await request({ hostname: '127.0.0.1', port, path: '/api/reports/student-summary', method: 'GET' });
        assert.strictEqual(res.status, 200);
        console.log('10. Dashboard Analytics & Student Summary Reports: PASS');

        // 11. Role-Based Login & Student Portal RBAC Enforcement
        if (authStatus.body.data.requireAuth) {
            // Student trying to sign in on Admin tab should be rejected with 403
            res = await request(
                { hostname: '127.0.0.1', port, path: '/api/auth/login', method: 'POST', headers: jsonHeaders },
                { username: testRoll1, password: testRoll1, expectedRole: 'Admin' }
            );
            assert.strictEqual(res.status, 403, 'Student must be blocked from Admin login tab');

            // Student signs in on Student tab
            res = await request(
                { hostname: '127.0.0.1', port, path: '/api/auth/login', method: 'POST', headers: jsonHeaders },
                { username: testRoll1, password: testRoll1, expectedRole: 'Student' }
            );
            assert.strictEqual(res.status, 200, 'Student login should succeed on Student tab');

            // Student can view own attendance & classes
            res = await request({ hostname: '127.0.0.1', port, path: '/api/student-portal/overview', method: 'GET' });
            assert.strictEqual(res.status, 200);
            assert.strictEqual(res.body.data.student.rollNo, testRoll1);
            assert.strictEqual(res.body.data.stats.presentCount, 1);
            assert.ok(res.body.data.classes.some(c => c._id === createdActivityId));

            // Student is blocked from Admin/Faculty APIs (403)
            const blockedPaths = ['/api/students', '/api/attendance', '/api/reports/dashboard', '/api/settings'];
            for (const bp of blockedPaths) {
                const blockedRes = await request({ hostname: '127.0.0.1', port, path: bp, method: 'GET' });
                assert.strictEqual(blockedRes.status, 403, `Student must get 403 on ${bp}`);
            }
            console.log('11. Student Role Login & RBAC Isolation: PASS');

            // Re-authenticate as Admin for Faculty RBAC check & cleanup
            await request(
                { hostname: '127.0.0.1', port, path: '/api/auth/login', method: 'POST', headers: jsonHeaders },
                { username: 'admin', password: process.env.ADMIN_TEST_PASSWORD || 'admin123', expectedRole: 'Admin' }
            );

            // 12. Faculty Role RBAC Check
            const facUser = `fac_${Date.now().toString().slice(-4)}`;
            res = await request(
                { hostname: '127.0.0.1', port, path: '/api/auth/users', method: 'POST', headers: jsonHeaders },
                { username: facUser, fullName: 'Test Faculty', password: 'facpassword', role: 'Faculty' }
            );
            assert.strictEqual(res.status, 201);
            const facId = res.body.data._id;

            res = await request(
                { hostname: '127.0.0.1', port, path: '/api/auth/login', method: 'POST', headers: jsonHeaders },
                { username: facUser, password: 'facpassword', expectedRole: 'Faculty' }
            );
            assert.strictEqual(res.status, 200);

            res = await request({ hostname: '127.0.0.1', port, path: '/api/students', method: 'GET' });
            assert.strictEqual(res.status, 200, 'Faculty should access /api/students');

            res = await request({ hostname: '127.0.0.1', port, path: '/api/settings', method: 'GET' });
            assert.strictEqual(res.status, 403, 'Faculty should be blocked from /api/settings');
            console.log('12. Faculty Role Login & RBAC Isolation: PASS');

            // Re-authenticate as Admin & remove test faculty user
            await request(
                { hostname: '127.0.0.1', port, path: '/api/auth/login', method: 'POST', headers: jsonHeaders },
                { username: 'admin', password: process.env.ADMIN_TEST_PASSWORD || 'admin123', expectedRole: 'Admin' }
            );
            await request({ hostname: '127.0.0.1', port, path: `/api/auth/users/${facId}`, method: 'DELETE' });
        } else {
            console.log('11. Student Role Login & RBAC Isolation: SKIPPED (requireAuth is false)');
        }

        // Cleanup temporary test records
        for (const sid of createdStudentIds) {
            await request({ hostname: '127.0.0.1', port, path: `/api/students/${sid}`, method: 'DELETE' });
        }
        if (createdActivityId) {
            await request({ hostname: '127.0.0.1', port, path: `/api/activities/${createdActivityId}`, method: 'DELETE' });
        }

        console.log('--- ALL INSTITUTIONAL API TESTS PASSED SUCCESSFULLY ---');
        server.close(() => process.exit(0));
    } catch (err) {
        console.error('Test execution failed:', err);
        server.close(() => process.exit(1));
    }
}

runTests();
