import express from 'express';
import cors from 'cors';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { config } from './config/env.js';
import { healthRouter } from './routes/health.routes.js';
import { notFound } from './middleware/not-found.js';
import { errorHandler } from './middleware/errors.js';
import { authRouter } from './routes/auth.routes.js';
import { studentRouter } from './routes/student.routes.js';
import { importRouter } from './routes/import.routes.js';
import { dashboardRouter } from './routes/dashboard.routes.js';
import { readOnlyRouter } from './routes/read-only.routes.js';
import { attendanceRouter } from './routes/attendance.routes.js';
import { smsRouter } from './routes/sms.routes.js';
import { pool } from './db/pool.js';
import { initializeDatabase } from './db/init.js';
import { resumePendingSms } from './services/sms.service.js';
import { settingsRouter } from './routes/settings.routes.js';
import { profilePictureDirectory } from './config/uploads.js';

const app = express();
app.disable('x-powered-by');
if (config.isProduction) app.set('trust proxy', 1);
app.use(cors({ origin: config.frontendOrigin, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: false, limit: '2mb' }));
const writeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
app.use((request, response, next) => {
  if (writeMethods.has(request.method) && request.get('origin') !== config.frontendOrigin) {
    response.status(403).json({ error: 'Request origin is not allowed.' });
    return;
  }
  next();
});
app.use('/uploads/student-profiles',express.static(profilePictureDirectory,{dotfiles:'deny',index:false,maxAge:'1d'}));

const PgSession = connectPgSimple(session);
app.use(session({
  name: 'alci.sid',
  store: new PgSession({ pool, tableName: 'user_sessions', createTableIfMissing: false, pruneSessionInterval: 60 * 15 }),
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: { httpOnly: true, secure: config.isProduction, sameSite: config.isProduction ? 'none' : 'lax', maxAge: 8 * 60 * 60 * 1000, path: '/' },
}));

app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/students', studentRouter);
app.use('/api/import', importRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/attendance', attendanceRouter);
app.use('/api/sms-history', smsRouter);
app.use('/api', readOnlyRouter);
app.use(notFound);
app.use(errorHandler);

async function start() {
  await pool.query('SELECT 1');
  await initializeDatabase();
  await resumePendingSms();
  app.listen(config.port, () => console.log(`ALCI Connect API listening on http://localhost:${config.port}`));
}
start().catch(async error => {
  const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
    ? error.code
    : 'unknown';
  console.error(`ALCI Connect API failed to start (database error code: ${code}). Check the private database connection and backend environment configuration.`);
  await pool.end();
  process.exitCode = 1;
});
