import type { User } from './types';

export const isAdmin = (user: User) => user.role === 'admin';

/** Same rule as the API: the front office reviews everything, staff only their own department. */
export const canReview = (user: User, department: string) => isAdmin(user) || user.department === department;
