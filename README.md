# I Nailed It

A responsive nail salon booking application with a React frontend and a Node.js/Express API backed by MySQL. Customers can create accounts, request appointments, and manage their bookings. Administrators can review customers and manage appointment statuses.

## Features

- User signup and login with salted scrypt password hashes and role-based access (`customer` and `admin`).
- MySQL `users` and `appointments` tables linked by a foreign key.
- Validated appointment create/read/update/delete API operations. Customers can view and cancel their own appointments; admins can view, update, and delete appointments.
- Customer and administrator dashboards.
- Optional SMTP email and Twilio SMS appointment notifications. Provider failures are logged and returned as notification status; they do not discard a saved booking.
- Responsive salon website and booking form.

## Technology

- Frontend: React, Vite, React Router
- Backend: Node.js, Express, mysql2
- Database: MySQL
- Deployment: GitHub Pages workflow for the frontend; Render blueprint for the API

## Local setup

Requirements: Node.js 20 or newer, npm, and a running MySQL server.

1. Create the database schema:

   ```sh
   mysql -u root -p < backend/schema.sql
   ```

   With XAMPP, start **Apache** and **MySQL** in the XAMPP Control Panel, open `http://localhost/phpmyadmin`, choose **Import**, and import `backend/schema.sql` instead. The defaults in `.env.example` match a standard XAMPP install (user `root`, no password).

2. Configure the API:

   ```sh
   cd backend
   npm ci
   ```

   Copy `.env.example` to `.env` and set the database connection and a private, randomly generated `TOKEN_SECRET` of at least 32 characters. For example, use `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` to generate the secret.

3. Start the API from the `backend` directory:

   ```sh
   npm start
   ```

   The API listens on `http://localhost:3000`; check `http://localhost:3000/api/health` for database connectivity.

4. In a second terminal, configure and start the frontend:

   ```sh
   cd frontend
   npm ci
   ```

   Copy `frontend/.env.example` to `frontend/.env` if you need to change the API URL, then run:

   ```sh
   npm run dev
   ```

   Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

## Administrator account

Sign up through the application first. Then grant administrator access directly in MySQL using the email address for that account:

```sql
USE i_nailed_it;
UPDATE users SET role = 'admin' WHERE email = 'owner@example.com';
```

Public signup always creates a customer account; users cannot assign themselves an administrator role.

## API overview

All API paths use the `/api` prefix.

| Method | Path | Access |
| --- | --- | --- |
| `POST` | `/auth/signup`, `/auth/login` | Public |
| `GET` | `/auth/me` | Signed in |
| `GET` | `/catalog` | Public |
| `POST` | `/appointments` | Public booking or signed-in booking |
| `GET` | `/appointments`, `/appointments/:id` | Signed in; customers see only their own |
| `PATCH` | `/appointments/:id` | Customer cancellation or admin status update |
| `DELETE` | `/appointments/:id` | Admin |
| `GET` | `/admin/overview`, `/admin/users` | Admin |

The frontend sends a bearer token for authenticated requests. Appointment prices are calculated from the API's service catalog rather than trusted from the browser.

## Email and SMS setup

Notifications are optional during local development. Set SMTP host/user/password (and sender details) to enable email. Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER` to enable SMS. Customer phone numbers should include their country code. Keep provider credentials in environment variables; do not commit `.env` files.

## Deployment

### Backend on Render

1. Create an externally hosted MySQL database and run `backend/schema.sql` against it.
2. Connect this repository to Render and apply the root `render.yaml` blueprint.
3. Set the Render service environment variables for the database, `TOKEN_SECRET`, and `FRONTEND_URL` (the exact GitHub Pages origin). Configure SMTP/Twilio values if notifications are required.
4. Confirm the service health check succeeds at `/api/health`.

### Frontend on GitHub Pages

1. In the GitHub repository, enable Pages with **GitHub Actions** as the build/deployment source.
2. Add the repository Actions variable `VITE_API_URL` with the deployed API URL ending in `/api`, for example `https://your-api.onrender.com/api`.
3. Push the frontend and workflow to the `main` branch, or run **Deploy frontend to GitHub Pages** manually. The workflow builds the Vite app with the repository path and includes a Pages fallback for React Router.
4. Update Render's `FRONTEND_URL` to the published Pages origin so API CORS accepts the site.

The deployment files automate builds and hosting configuration; actual public deployment requires the repository's GitHub Pages settings, a deployed database/API, and provider credentials.

## Screenshots

Screenshots from the current UI:

### Home
![Home page](./frontend/src/screenshots/Home.png)

### Booking
![Booking page](./frontend/src/screenshots/Booking.png)

### Services
![Services page](./frontend/src/screenshots/Service.png)

### About
![About page](./frontend/src/screenshots/About.png)

## Git history

The project repository retains its Git commit history. Use `git log --oneline` to view it.
