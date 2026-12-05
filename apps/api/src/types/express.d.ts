import type { AuthUser } from '../modules/users/users.service.js';

declare module 'express-serve-static-core' {
  interface Request {
    currentUser?: AuthUser;
  }
}
