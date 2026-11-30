import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { t } from './i18n/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import { lang } from './middleware/lang.js';
import { limiter } from './middleware/rateLimit.js';
import authRoutes from './routes/auth.js';
import bookingRoutes from './routes/bookings.js';
import roomRoutes from './routes/rooms.js';
import userRoutes from './routes/users.js';

const app = express();

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
// Language first, so every response (including rate-limit errors) is translated.
app.use(lang);
app.use(limiter({ limit: 100 }));

app.use(express.json());
app.use(cookieParser());

if (env.NODE_ENV === 'development') app.use(morgan('dev'));

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: t(req.lang, 'health.ok') });
});

app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/users', userRoutes);
app.use((req, res) => {
  res.status(404).json({ success: false, code: 'errors.routeNotFound', message: t(req.lang, 'errors.routeNotFound') });
});
app.use(errorHandler);

export default app;
