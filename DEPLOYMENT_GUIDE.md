# Deployment Guide: GitHub + MongoDB Atlas + Render

This project is configured as one Node.js web service: Render serves both the frontend and the API from the same deployment.

## 1. Prepare the project

- Keep `.env` on your computer only. It is ignored by Git.
- `.env.example` is a template and contains no real credentials.
- Do not upload `node_modules/` or local MongoDB `data/` files.
- Use Node.js 20.19.0 or newer.

## 2. Create a GitHub repository

1. Sign in at https://github.com/.
2. Create a new repository named `Smart-Curriculum-Attendance-App`.
3. Choose **Private** for a college project unless you intentionally want the source code public.
4. Do not initialize the repository with a README, `.gitignore`, or license; this project already has those files.
5. Copy the new repository's HTTPS URL.

Open PowerShell in this project folder and run:

```powershell
git init
git add .
git status
git commit -m "Prepare project for deployment"
git branch -M main
git remote add origin YOUR_GITHUB_REPOSITORY_URL
git push -u origin main
```

Before committing, inspect the output of `git status`. Confirm that `.env`, `node_modules/`, and `data/` are not listed. If `.env` was ever committed to a repository, remove it from Git history and rotate its database password/credentials.

For later code updates:

```powershell
git add .
git commit -m "Describe your changes"
git push
```

## 3. Create a MongoDB Atlas database

1. Sign in or register at https://www.mongodb.com/atlas.
2. Create a cluster using an available free/shared option.
3. In **Database Access**, create a database user and a strong password.
4. In **Network Access**, allow connections from the Render service. Prefer the hosting provider's documented outbound IP addresses when available. For a college demo, if you temporarily use `0.0.0.0/0`, use a strong database password and a database user with only the permissions the app needs; do not use an administrator account.
5. Select **Connect → Drivers** and copy the Node.js connection string.
6. Replace the username, password, and database name in the URI. URL-encode special characters in the password.

Do not paste the Atlas URI into source code or commit it. Add it only as an environment variable in Render.

## 4. Create the Render web service

1. Sign in at https://render.com/.
2. Choose **New → Web Service** and connect GitHub if prompted.
3. Select the `Smart-Curriculum-Attendance-App` repository.
4. Use these settings:

   | Setting | Value |
   |---|---|
   | Runtime | Node |
   | Branch | `main` |
   | Root Directory | Leave blank |
   | Build Command | `npm ci` |
   | Start Command | `npm start` |
   | Health Check Path | `/api/health` |

5. Add these environment variables in the Render service settings:

   | Key | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `MONGODB_URI` | Your MongoDB Atlas connection string |

6. Create the service and wait for the first deployment to finish.
7. Open the generated Render URL. Check both the homepage and `/api/health`.

The application listens on the `PORT` value supplied by Render and waits for MongoDB to connect before opening the HTTP server. A missing or invalid production `MONGODB_URI` causes startup to fail rather than silently trying to use local MongoDB.

## 5. Verify the live application

Use dummy/demo data and check:

- Homepage and dashboard load.
- Student add, search, edit, and delete operations work.
- Attendance can be marked and duplicate attendance is prevented.
- Curriculum activities can be added and viewed.
- Dashboard and student summary reports load.
- Data remains after refreshing the page.

Check the Render service logs if the deployment fails. Common causes are an incorrect Atlas URI, an incorrect database username/password, or Atlas network access blocking the Render service.

## Security limitation before public use

The current app does not implement login or API authorization. A public deployment therefore allows visitors to access the CRUD API. Keep the deployment for dummy-data demonstration only until authentication and authorization are implemented. Do not store real student records or personal information in this public demo.
