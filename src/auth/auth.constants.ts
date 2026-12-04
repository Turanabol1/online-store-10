import type { Role } from '../users/enums/role.enum.js';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';

// Дані, які JwtStrategy повертає в req.user
export interface JwtUser {
  id: string;
  email: string;
  role: Role;
}

// Корисне навантаження підписаного Access Token
export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}
