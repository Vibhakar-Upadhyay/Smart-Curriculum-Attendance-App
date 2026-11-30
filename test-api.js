// test-api.js
// Read-only API smoke tests. Requires a reachable MongoDB database.

require('dotenv').config();

// Use a separate test port so the test does not collide with the normal app.
process.env.PORT = process.env.TEST_PORT || '5050';

const mongoose = require('mongoose');
const { once } = require('events');
const { startServer } = require('./server');

const runTests = async () => {
    let server;
    let failures = 0;

    const check = async (label, endpoint, validate) => {
        try {
            const response = await fetch(`http://127.0.0.1:${process.env.PORT}${endpoint}`);
            const body = await response.json();
            const passed = response.status === 200 && validate(body);
            console.log(`${passed ? '✅ PASS' : '❌ FAIL'} ${label}`);
            if (!passed) failures += 1;
        } catch (error) {
            failures += 1;
            console.log(`❌ FAIL ${label}: ${error.message}`);
        }
    };

    try {
        console.log('--- STARTING READ-ONLY API SMOKE TESTS ---');
        server = await startServer();
        if (!server.listening) await once(server, 'listening');

        await check('Health check', '/api/health', body => body.success === true);
        await check('Students endpoint', '/api/students', body => body.success === true && Array.isArray(body.data));
        await check('Attendance endpoint', '/api/attendance', body => body.success === true && Array.isArray(body.data));
        await check('Activities endpoint', '/api/activities', body => body.success === true && Array.isArray(body.data));
        await check('Dashboard report', '/api/reports/dashboard', body => body.success === true && typeof body.data === 'object');
        await check('Student summary report', '/api/reports/student-summary', body => body.success === true && Array.isArray(body.data));

        if (failures > 0) {
            throw new Error(`${failures} smoke test(s) failed.`);
        }
        console.log('--- ALL API SMOKE TESTS PASSED ---');
    } finally {
        if (server) {
            await new Promise((resolve, reject) => {
                server.close(error => error ? reject(error) : resolve());
            });
        }
        await mongoose.disconnect();
    }
};

runTests().catch(error => {
    console.error('API smoke tests could not complete:', error.message);
    process.exitCode = 1;
});
