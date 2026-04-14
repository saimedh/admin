const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

// In-memory user store (persists as long as server runs)
// In production, replace with a database
const users = [
  {
    id: uuidv4(),
    name: 'Alice Admin',
    email: 'admin@demo.com',
    password: bcrypt.hashSync('admin123', 10),
    role: 'admin',
    avatar: 'AA',
    createdAt: new Date().toISOString(),
    lastLogin: null
  },
  {
    id: uuidv4(),
    name: 'Eddie Editor',
    email: 'editor@demo.com',
    password: bcrypt.hashSync('editor123', 10),
    role: 'editor',
    avatar: 'EE',
    createdAt: new Date().toISOString(),
    lastLogin: null
  },
  {
    id: uuidv4(),
    name: 'Victor Viewer',
    email: 'viewer@demo.com',
    password: bcrypt.hashSync('viewer123', 10),
    role: 'viewer',
    avatar: 'VV',
    createdAt: new Date().toISOString(),
    lastLogin: null
  }
];

// Role hierarchy: admin > editor > viewer
const ROLES = {
  ADMIN: 'admin',
  EDITOR: 'editor',
  VIEWER: 'viewer'
};

const ROLE_PERMISSIONS = {
  admin: ['view_dashboard', 'view_analytics', 'edit_content', 'delete_content', 'manage_users', 'view_reports', 'export_data', 'system_settings'],
  editor: ['view_dashboard', 'view_analytics', 'edit_content', 'view_reports'],
  viewer: ['view_dashboard', 'view_reports']
};

const getUsers = () => users;

const findUserByEmail = (email) => users.find(u => u.email === email.toLowerCase());

const findUserById = (id) => users.find(u => u.id === id);

const updateUserRole = (userId, newRole) => {
  const user = users.find(u => u.id === userId);
  if (!user) return null;
  if (!Object.values(ROLES).includes(newRole)) return null;
  user.role = newRole;
  return user;
};

const updateUserLastLogin = (userId) => {
  const user = users.find(u => u.id === userId);
  if (user) user.lastLogin = new Date().toISOString();
};

const createUser = (name, email, password, role = 'viewer') => {
  const newUser = {
    id: uuidv4(),
    name,
    email: email.toLowerCase(),
    password: bcrypt.hashSync(password, 10),
    role,
    avatar: name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2),
    createdAt: new Date().toISOString(),
    lastLogin: null
  };
  users.push(newUser);
  return newUser;
};

const getUserPermissions = (role) => ROLE_PERMISSIONS[role] || [];

module.exports = {
  getUsers,
  findUserByEmail,
  findUserById,
  updateUserRole,
  updateUserLastLogin,
  createUser,
  getUserPermissions,
  ROLES,
  ROLE_PERMISSIONS
};
