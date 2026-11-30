# Smart Curriculum Activity & Attendance App

A web application for managing student profiles, curriculum activities, daily attendance, and student-wise attendance reports.

## Technology

- **Backend:** Node.js and Express.js
- **Database:** MongoDB with Mongoose
- **Frontend:** HTML5, CSS3, and Vanilla JavaScript
- **Hosting-ready:** Express serves the frontend and API from the same Node.js service.

## Requirements

- Node.js **20.19.0 or newer**
- npm (included with Node.js)
- MongoDB running locally for local development, or a MongoDB Atlas connection string for cloud deployment

## Run locally on Windows

1. Open this project folder in VS Code.
2. Create your local environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Open `.env` and set `MONGODB_URI` to your local MongoDB connection string. The example file already contains the default local URI.
4. Install dependencies:

   ```powershell
   npm install
   ```

5. Start the application:

   ```powershell
   npm start
   ```

6. Open `http://localhost:5000` in your browser.
7. Check the service health at `http://localhost:5000/api/health`.

## API smoke tests

With a reachable MongoDB database configured in `.env`, run:

```powershell
npm test
```

The tests use port `5050` by default and check the health, student, attendance, activity, and report read endpoints. They do not create or delete application records. Set `TEST_PORT` to use another test port.

## Deploy to GitHub and Render

See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for the step-by-step instructions.

## Important security note

This project currently has no user login, role-based access control, or API authorization. Anyone who can reach the deployed site can use its student, attendance, and activity endpoints. Deploy it only as a college demo with dummy data until authentication and authorization are added. Do not enter real or confidential student information on a public deployment.

## Project structure

- `server.js` – Express application and server startup
- `config/db.js` – MongoDB connection helper
- `models/` – Mongoose models for students, attendance, and activities
- `routes/` – API routes
- `public/` – Frontend HTML, CSS, and JavaScript
- `test-api.js` – Read-only API smoke tests
- `DEPLOYMENT_GUIDE.md` – GitHub, MongoDB Atlas, and Render deployment steps
- `VIVA_GUIDE.md` – Viva preparation notes

## Environment variables

| Variable | Purpose |
|---|---|
| `PORT` | Port used by the Express server; defaults to `5000` locally. The hosting platform supplies this in production. |
| `MONGODB_URI` | MongoDB connection string. Required in production. |
| `NODE_ENV` | Set to `production` on the hosting platform. |

Never upload your real `.env` file or database credentials to GitHub. `.env.example` is a safe template.
