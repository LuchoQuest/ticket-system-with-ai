import type { AuthUser, UserRole } from './types';

interface DemoUser extends AuthUser {
  password: string;
}

const STORAGE_KEY = 'sysdatec_demo_user';

// Prompt: Build a frontend-only demo authentication module in TypeScript for React with fixed admin, 
// support agent, and customer roles; include typed users, credential validation, localStorage session 
// persistence, logout, role labels, assignable support users, and permission helpers, while clearly keeping 
// the design suitable for a local product demo rather than production authentication.

const demoUsers: DemoUser[] = [
  {
    id: 1,
    name: 'Admin Sysdatec',
    email: 'admin@sysdatec.com',
    password: 'admin123',
    role: 'admin'
  },
  {
    id: 2,
    name: 'Test User',
    email: 'agente@sysdatec.com',
    password: 'agente123',
    role: 'agent'
  },
  {
    id: 3,
    name: 'Cliente Demo',
    email: 'cliente@demo.com',
    password: 'cliente123',
    role: 'customer'
  }
];

export const assignableUsers: AuthUser[] = demoUsers
  .filter(user => user.role === 'admin' || user.role === 'agent')
  .map(({ id, name, email, role }) => ({ id, name, email, role }));

export const roleLabels: Record<UserRole, string> = {
  admin: 'Administrador',
  agent: 'Agente de soporte',
  customer: 'Cliente'
};

export const demoCredentials = demoUsers.map(({ email, password, role }) => ({
  email,
  password,
  role
}));

export const login = (email: string, password: string): AuthUser => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = demoUsers.find(
    item => item.email.toLowerCase() === normalizedEmail && item.password === password
  );

  if (!user) {
    throw new Error('Credenciales incorrectas');
  }

  const authUser: AuthUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(authUser));
  return authUser;
};

export const getStoredUser = (): AuthUser | null => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return null;
  }
};

export const logout = () => {
  localStorage.removeItem(STORAGE_KEY);
};

export const canViewAudit = (user: AuthUser) => user.role === 'admin';

export const canManageTickets = (user: AuthUser) => user.role === 'admin' || user.role === 'agent';
