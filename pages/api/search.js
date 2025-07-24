import { getServerSession } from 'next-auth/next';
import { authOptions } from './auth/[...nextauth]';
import { prisma } from '../../lib/prisma';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', roles: ['admin'] },
  { name: 'Departments', href: '/departments', roles: ['admin', 'user'] },
  { name: 'Employees', href: '/employees', roles: ['admin', 'user'] },
  { name: 'Cheques', href: '/cheques', roles: ['admin', 'user'] },
  { name: 'Service Providers', href: '/service-providers', roles: ['admin'] },
  { name: 'Activity Logs', href: '/activity-logs', roles: ['admin', 'user'] },
  { name: 'User Management', href: '/admin/users', roles: ['admin'] },
];

export default async function handler(req, res) {
  const session = await getServerSession(req, res, authOptions);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });
  const q = (req.query.q || '').toLowerCase();
  if (!q) return res.status(200).json([]);

  // Menu items
  const menuMatches = navigation
    .filter(item => item.roles.includes(session.user.role))
    .filter(item => item.name.toLowerCase().includes(q))
    .map(item => ({ type: 'menu', id: item.href, name: item.name, href: item.href }));

  // Employees (by name)
  const employees = await prisma.employee.findMany({
    where: { name: { contains: q, mode: 'insensitive' } },
    select: { id: true, name: true },
    take: 10,
  });
  const employeeMatches = employees.map(emp => ({ type: 'employee', id: emp.id, name: emp.name }));

  // Cheques (by cheque number)
  const cheques = await prisma.cheque.findMany({
    where: { chequeNo: { contains: q, mode: 'insensitive' } },
    select: { id: true, chequeNo: true },
    take: 10,
  });
  const chequeMatches = cheques.map(chq => ({ type: 'cheque', id: chq.id, name: chq.chequeNo }));

  // Departments (by name)
  const departments = await prisma.department.findMany({
    where: { name: { contains: q, mode: 'insensitive' } },
    select: { id: true, name: true },
    take: 10,
  });
  const departmentMatches = departments.map(dept => ({
    type: 'department',
    id: dept.id,
    name: dept.name,
  }));

  // Users (by name)
  const users = await prisma.user.findMany({
    where: { name: { contains: q, mode: 'insensitive' } },
    select: { id: true, name: true, email: true, role: true },
    take: 10,
  });
  const userMatches = users.map(u => ({
    type: 'user',
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
  }));

  // Service Providers (by name)
  const serviceProviders = await prisma.serviceProvider.findMany({
    where: { name: { contains: q, mode: 'insensitive' } },
    select: { id: true, name: true },
    take: 10,
  });
  const serviceProviderMatches = serviceProviders.map(sp => ({
    type: 'serviceProvider',
    id: sp.id,
    name: sp.name,
  }));

  res
    .status(200)
    .json([
      ...menuMatches,
      ...employeeMatches,
      ...chequeMatches,
      ...departmentMatches,
      ...userMatches,
      ...serviceProviderMatches,
    ]);
}
