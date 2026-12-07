import { Router } from 'express';

import { validate } from '../../common/middleware/validate.js';
import { limit } from '../../common/middleware/rate-limit.js';
import { requirePasswordResetHandoff } from '../../common/middleware/password-reset-handoff.js';
import { csrfGuard } from '../../common/middleware/csrf.js';
import { AuthController } from './auth.controller.js';
import {
  forgotPasswordSchema,
  googleAuthSchema,
  googleExchangeSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from './auth.schemas.js';
import { authenticate } from '../../common/middleware/authenticate.js';
import { refreshGuard } from '../../common/middleware/refresh-guard.js';

const authRoutes = Router();

authRoutes.post('/register', limit(5), validate({ body: registerSchema }), AuthController.register);
authRoutes.post('/login', limit(5), validate({ body: loginSchema }), AuthController.login);
authRoutes.get('/google', limit(10), AuthController.googleRedirect);
authRoutes.get('/google/callback', limit(10), AuthController.googleCallback);
authRoutes.post(
  '/google',
  limit(10),
  validate({ body: googleAuthSchema }),
  AuthController.google,
);
authRoutes.post(
  '/google/exchange',
  limit(10),
  validate({ body: googleExchangeSchema }),
  AuthController.exchangeGoogleCode,
);
authRoutes.post('/refresh', limit(20), csrfGuard, refreshGuard, AuthController.refresh);
authRoutes.post('/logout', authenticate, AuthController.logout);
authRoutes.post('/logout-all', authenticate, AuthController.logoutAll);
authRoutes.post(
  '/forgot-password',
  requirePasswordResetHandoff,
  limit(3),
  validate({ body: forgotPasswordSchema }),
  AuthController.forgotPassword,
);
authRoutes.post(
  '/reset-password',
  limit(5),
  validate({ body: resetPasswordSchema }),
  AuthController.resetPassword,
);
authRoutes.get('/me', authenticate, AuthController.me);

export { authRoutes };