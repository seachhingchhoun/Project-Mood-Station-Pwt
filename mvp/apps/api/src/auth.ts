import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { AuthenticatedUser, Role } from './types.js';
import { store } from './dataStore.js';

const secret = process.env.JWT_SECRET || 'mood-station-local-demo-secret-change-me';

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

export function signToken(user: AuthenticatedUser) {
  return jwt.sign(user, secret, { expiresIn: '8h' });
}

export function authenticate(request: AuthRequest, response: Response, next: NextFunction) {
  const token = request.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return response.status(401).json({ message: 'Sesi tidak ditemukan. Silakan login kembali.' });
  try {
    const payload = jwt.verify(token, secret) as AuthenticatedUser;
    const currentUser = store.users.find((user) => user.id === payload.id && user.isActive);
    if (!currentUser) return response.status(401).json({ message: 'Akun tidak aktif.' });
    request.user = { id: currentUser.id, fullName: currentUser.fullName, email: currentUser.email, role: currentUser.role, mustChangePassword: currentUser.mustChangePassword };
    next();
  } catch {
    return response.status(401).json({ message: 'Sesi sudah berakhir. Silakan login kembali.' });
  }
}

export const requireRole = (...roles: Role[]) =>
  (request: AuthRequest, response: Response, next: NextFunction) => {
    if (!request.user || !roles.includes(request.user.role)) {
      return response.status(403).json({ message: 'Anda tidak memiliki akses ke fitur ini.' });
    }
    next();
  };

export const requirePasswordChanged = (request: AuthRequest, response: Response, next: NextFunction) => {
  if (request.user?.mustChangePassword) return response.status(428).json({ message: 'Password sementara wajib diganti sebelum melanjutkan.' });
  next();
};

