# I Nailed It

A responsive nail salon booking application with a React frontend and a Node.js/Express API backed by MySQL. Customers can create accounts, request appointments, and manage their bookings. Administrators can review customers and manage appointment statuses.

## Live demo

- Website (GitHub Pages): https://osman-fatima.github.io/i-nailed-it-website/
- Website mirror (Netlify): https://inailedit-website.netlify.app
- API (Railway): https://i-nailed-it-backend-production.up.railway.app/api/health

## Features

- User signup and login with salted scrypt password hashes and role-based access (`customer` and `admin`).
- MySQL `users` and `appointments` tables linked by a foreign key.
- Protection against SQL injection (prepared statements) and password guessing (sign-in attempts are limited for 15 minutes after 5 wrong passwords).
- Validated appointment create/read/update/delete API operations. Customers can view and cancel their own appointments; admins can view, update, and delete appointments.
- Customer and administrator dashboards.
- Optional SMTP email and Twilio SMS appointment notifications. Provider failures are logged and returned as notification status; they do not discard a saved booking.
- Responsive salon website and booking form.

## Technology

- Frontend: React, Vite, React Router
- Backend: Node.js, Express, mysql2
- Database: MySQL
- Deployment: GitHub Pages for the frontend (with a Netlify mirror); Railway for the API and database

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

The API and MySQL database run on Railway, and the website runs on GitHub Pages, with a mirror on Netlify.

### Backend and database on Railway

1. Create a project and add a **MySQL** database.
2. Add this GitHub repository as a second service. In its settings, set the root directory to `/backend` and choose the branch to deploy.
3. Add these service variables, plus a private random `TOKEN_SECRET` of at least 32 characters:

   ```text
   DB_HOST=${{MySQL.MYSQLHOST}}
   DB_PORT=${{MySQL.MYSQLPORT}}
   DB_USER=${{MySQL.MYSQLUSER}}
   DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}
   DB_NAME=i_nailed_it
   DB_AUTO_SETUP=true
   DB_SERVER_PUBLIC_KEY=paste-the-value-from-the-mysql-console
   FRONTEND_URL=https://your-name.github.io,https://your-site.netlify.app
   ```

   To get `DB_SERVER_PUBLIC_KEY`, open the MySQL service's **Console** and run `base64 -w0 /var/lib/mysql/public_key.pem`.

4. Generate a public domain and confirm that `/api/health` returns `{"status":"ok"}`. The tables are created on first start.
5. To enable email or SMS, add the SMTP or Twilio variables from `backend/.env.example`.

### Website on GitHub Pages

1. In the repository settings, open **Pages** and set the source to **GitHub Actions**.
2. Under **Secrets and variables > Actions > Variables**, add `VITE_API_URL` with the API address ending in `/api`.
3. Push to `main`, or run **Deploy frontend to GitHub Pages** from the Actions tab. `.github/workflows/deploy-frontend.yml` builds and publishes the site.
4. Make sure Railway's `FRONTEND_URL` includes the Pages origin without the repository path, for example `https://your-name.github.io`.

### Website mirror on Netlify

1. Import this repository; `netlify.toml` supplies the build settings.
2. Add the environment variable `VITE_API_URL` with the API address ending in `/api`, for example `https://your-api.up.railway.app/api`, then deploy.
3. Make sure Railway's `FRONTEND_URL` includes the published Netlify address.

## Screenshots

The people and bookings shown are sample data.

### Home
![Home page](./frontend/src/screenshots/Home.png)

### Login and signup
![Login page](./frontend/src/screenshots/Login.png)

### Booking
![Booking page](./frontend/src/screenshots/Booking.png)

### User dashboard
![User dashboard](./frontend/src/screenshots/MyAccount.png)

### Admin dashboard
![Admin dashboard](./frontend/src/screenshots/Admin.png)

### Services
![Services page](./frontend/src/screenshots/Service.png)

### About
![About page](./frontend/src/screenshots/About.png)

## Git history

The project repository retains its Git commit history. Use `git log --oneline` to view it.
