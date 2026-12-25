require('dotenv').config();

const express = require('express');
const cors = require('cors');
const {
  createHmac,
  randomBytes,
  scrypt: scryptCallback,
  timingSafeEqual,
} = require('node:crypto');
const { promisify } = require('node:util');
const db = require('./db');
const catalog = require('./catalog');
const { createLoginLimiter } = require('./login-limiter');
const { notifyCustomer } = require('./notifications');
const { setupDatabase } = require('./setup-db');
const { validateSignup, validateAppointment } = require('./validation');

const scrypt = promisify(scryptCallback);
const app = express();
// Hosting platforms such as Railway put one proxy in front of the API.
app.set('trust proxy', 1);
const loginLimiter = createLoginLimiter();
const tokenSecret = process.env.TOKEN_SECRET;
const tokenLifetimeSeconds = 60 * 60 * 24;

if (!tokenSecret || tokenSecret.length < 32) {
  throw new Error('TOKEN_SECRET must be set to a random value of at least 32 characters.');
}

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    const error = new Error('This origin is not allowed by the API CORS policy.');
    error.status = 403;
    return callback(error);
  },
}));
app.use(express.json({ limit: '20kb' }));

function createToken(userId) {
  const payload = Buffer.from(JSON.stringify({
    sub: String(userId),
    exp: Math.floor(Date.now() / 1000) + tokenLifetimeSeconds,
  })).toString('base64url');
  const signature = createHmac('sha256', tokenSecret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function readToken(token) {
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;

  const expected = createHmac('sha256', tokenSecret).update(payload).digest();
  let supplied;
  try {
    supplied = Buffer.from(signature, 'base64url');
  } catch {
    return null;
  }
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded.sub || !Number.isInteger(decoded.exp) || decoded.exp <= Date.now() / 1000) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

async function setCurrentUser(req, res, required) {
  const header = req.get('authorization') || '';
  if (!header) {
    if (required) res.status(401).json({ message: 'Sign in to continue.' });
    return false;
  }

  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match ? readToken(match[1]) : null;
  if (!token) {
    res.status(401).json({ message: 'Your session is invalid or has expired.' });
    return false;
  }

  const [users] = await db.execute(
    'SELECT id, full_name, email, phone, role FROM users WHERE id = ? LIMIT 1',
    [token.sub]
  );
  if (!users.length) {
    res.status(401).json({ message: 'Your account is no longer available.' });
    return false;
  }
  req.user = users[0];
  return true;
}

function authenticate(req, res, next) {
  setCurrentUser(req, res, true)
    .then((isAuthenticated) => {
      if (isAuthenticated) next();
    })
    .catch(next);
}

function optionalAuthenticate(req, res, next) {
  if (!req.get('authorization')) return next();
  setCurrentUser(req, res, true)
    .then((isAuthenticated) => {
      if (isAuthenticated) next();
    })
    .catch(next);
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Administrator access is required.' });
  }
  return next();
}

async function createPasswordHash(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${hash.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  const [scheme, salt, expectedHex] = storedHash.split('$');
  if (scheme !== 'scrypt' || !salt || !/^[a-f0-9]{128}$/i.test(expectedHex || '')) {
    return false;
  }
  const actual = await scrypt(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  return timingSafeEqual(actual, expected);
}

function sessionResponse(user) {
  return {
    token: createToken(user.id),
    user: {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      phone: user.phone,
      role: user.role,
    },
  };
}

function safeAppointment(appointment) {
  return {
    ...appointment,
    services: typeof appointment.services === 'string'
      ? JSON.parse(appointment.services)
      : appointment.services,
    extras: typeof appointment.extras === 'string'
      ? JSON.parse(appointment.extras)
      : appointment.extras,
  };
}

function formatAppointmentDate(date) {
  return date instanceof Date ? date.toISOString().slice(0, 10) : String(date).slice(0, 10);
}

app.get('/api/health', async (req, res) => {
  await db.query('SELECT 1');
  res.json({ status: 'ok' });
});

app.post('/api/auth/signup', async (req, res) => {
  const validation = validateSignup(req.body);
  if (validation.error) return res.status(400).json({ message: validation.error });

  const { fullName, email, phone, password } = validation.value;
  const passwordHash = await createPasswordHash(password);
  try {
    const [result] = await db.execute(
      'INSERT INTO users (full_name, email, phone, password_hash) VALUES (?, ?, ?, ?)',
      [fullName, email, phone || null, passwordHash]
    );
    const user = {
      id: result.insertId,
      full_name: fullName,
      email,
      phone: phone || null,
      role: 'customer',
    };
    return res.status(201).json(sessionResponse(user));
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    throw error;
  }
});

app.post('/api/auth/login', async (req, res) => {
  const email = typeof req.body?.email === 'string'
    ? req.body.email.trim().toLowerCase()
    : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254
    || password.length < 1 || password.length > 128) {
    return res.status(400).json({ message: 'Enter a valid email and password.' });
  }

  const retryAfter = loginLimiter.attempt(req.ip, email);
  if (retryAfter) {
    const minutes = Math.ceil(retryAfter / 60);
    return res.status(429).set('Retry-After', String(retryAfter)).json({
      message: `Too many sign-in attempts. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`,
    });
  }

  const [users] = await db.execute('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
  const user = users[0];
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return res.status(401).json({ message: 'Email or password is incorrect.' });
  }
  loginLimiter.succeed(req.ip, email);
  return res.json(sessionResponse(user));
});

app.get('/api/auth/me', authenticate, (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      fullName: req.user.full_name,
      email: req.user.email,
      phone: req.user.phone,
      role: req.user.role,
    },
  });
});

app.post('/api/auth/logout', authenticate, (req, res) => res.status(204).end());
app.get('/api/catalog', (req, res) => res.json(catalog));

app.post('/api/appointments', optionalAuthenticate, async (req, res) => {
  const validation = validateAppointment(req.body, req.user, catalog);
  if (validation.error) return res.status(400).json({ message: validation.error });
  const appointment = validation.value;
  const [result] = await db.execute(
    `INSERT INTO appointments
      (user_id, customer_name, email, phone, appointment_date, services, extras, note, total_price)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      appointment.userId,
      appointment.customerName,
      appointment.email,
      appointment.phone,
      appointment.appointmentDate,
      JSON.stringify(appointment.services),
      JSON.stringify(appointment.extras),
      appointment.note,
      appointment.totalPrice,
    ]
  );

  const notifications = await notifyCustomer(
    appointment,
    'Your I Nailed It appointment request',
    `Hi ${appointment.customerName}, we received your appointment request for ${appointment.appointmentDate}. We will contact you to confirm.`
  );
  return res.status(201).json({
    message: 'Appointment request received.',
    appointmentId: result.insertId,
    notifications,
  });
});

app.get('/api/appointments', authenticate, async (req, res) => {
  const [appointments] = req.user.role === 'admin'
    ? await db.execute('SELECT * FROM appointments ORDER BY appointment_date DESC, id DESC')
    : await db.execute(
      'SELECT * FROM appointments WHERE user_id = ? ORDER BY appointment_date DESC, id DESC',
      [req.user.id]
    );
  res.json(appointments.map(safeAppointment));
});

app.get('/api/appointments/:id', authenticate, async (req, res) => {
  const [appointments] = req.user.role === 'admin'
    ? await db.execute('SELECT * FROM appointments WHERE id = ? LIMIT 1', [req.params.id])
    : await db.execute(
      'SELECT * FROM appointments WHERE id = ? AND user_id = ? LIMIT 1',
      [req.params.id, req.user.id]
    );
  if (!appointments.length) return res.status(404).json({ message: 'Appointment not found.' });
  return res.json(safeAppointment(appointments[0]));
});

app.patch('/api/appointments/:id', authenticate, async (req, res) => {
  const [appointments] = await db.execute(
    req.user.role === 'admin'
      ? 'SELECT * FROM appointments WHERE id = ? LIMIT 1'
      : 'SELECT * FROM appointments WHERE id = ? AND user_id = ? LIMIT 1',
    req.user.role === 'admin' ? [req.params.id] : [req.params.id, req.user.id]
  );
  const appointment = appointments[0];
  if (!appointment) return res.status(404).json({ message: 'Appointment not found.' });

  const status = req.body?.status;
  const validStatuses = ['requested', 'confirmed', 'completed', 'cancelled'];
  if (req.user.role === 'admin') {
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Choose a valid appointment status.' });
    }
  } else if (status !== 'cancelled' || ['completed', 'cancelled'].includes(appointment.status)) {
    return res.status(403).json({ message: 'You may only cancel an active appointment.' });
  }

  await db.execute('UPDATE appointments SET status = ? WHERE id = ?', [status, appointment.id]);
  let notifications = null;
  if (status !== appointment.status) {
    notifications = await notifyCustomer(
      appointment,
      'An update to your I Nailed It appointment',
      `Hi ${appointment.customer_name}, your appointment request for ${formatAppointmentDate(appointment.appointment_date)} is now ${status}.`
    );
  }
  return res.json({ message: 'Appointment updated.', status, notifications });
});

app.delete('/api/appointments/:id', authenticate, requireAdmin, async (req, res) => {
  const [result] = await db.execute('DELETE FROM appointments WHERE id = ?', [req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ message: 'Appointment not found.' });
  return res.status(204).end();
});

app.get('/api/admin/overview', authenticate, requireAdmin, async (req, res) => {
  const [[stats]] = await db.execute(
    `SELECT COUNT(*) AS appointments,
      SUM(status = 'requested') AS requested,
      SUM(status = 'confirmed') AS confirmed,
      (SELECT COUNT(*) FROM users WHERE role = 'customer') AS customers
     FROM appointments`
  );
  const [appointments] = await db.execute(
    'SELECT * FROM appointments ORDER BY created_at DESC LIMIT 10'
  );
  res.json({ stats, appointments: appointments.map(safeAppointment) });
});

app.get('/api/admin/users', authenticate, requireAdmin, async (req, res) => {
  const [users] = await db.execute(
    'SELECT id, full_name AS fullName, email, phone, role, created_at AS createdAt FROM users ORDER BY created_at DESC'
  );
  res.json(users);
});

app.use((req, res) => res.status(404).json({ message: 'API route not found.' }));

app.use((error, req, res, next) => {
  console.error('API request failed:', error);
  if (res.headersSent) return next(error);
  const status = error.type === 'entity.parse.failed' ? 400 : (error.status || 500);
  return res.status(status).json({
    message: status === 400
      ? 'Request body must contain valid JSON.'
      : status === 403
        ? 'This origin is not allowed by the API CORS policy.'
        : 'An unexpected server error occurred.',
  });
});

async function start() {
  if (process.env.DB_AUTO_SETUP === 'true') await setupDatabase();
  await db.query('SELECT 1');
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => console.log(`I Nailed It API listening on port ${port}`));
}

start().catch((error) => {
  console.error('Unable to start the API:', error);
  process.exitCode = 1;
});
