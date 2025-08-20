import { getServerSession } from 'next-auth/next';
import { authOptions } from './auth/[...nextauth]';
import { prisma } from '../../lib/prisma';
import { cache, cacheKeyFromRequest } from '../../lib/cache';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', roles: ['admin'] },
  { name: 'Departments', href: '/departments', roles: ['admin', 'user'] },
  { name: 'Students', href: '/students', roles: ['admin', 'user'] },
  { name: 'Cheques', href: '/cheques', roles: ['admin', 'user'] },
  { name: 'Service Providers', href: '/service-providers', roles: ['admin'] },
  { name: 'Expense Tracker', href: '/expenses', roles: ['admin', 'user'] },
  { name: 'Employee Repository', href: '/employee-repository', roles: ['admin', 'user'] },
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

  // Cached parallel entity lookups
  const key = cacheKeyFromRequest(req, `global-search:${q}`);
  const { students, cheques, departments, users, serviceProviders, employees } = await cache.wrap(
    key,
    10000,
    async () => {
      const [students, cheques, departments, users, serviceProviders, employees] = await Promise.all([
        prisma.student.findMany({
          where: { name: { contains: q, mode: 'insensitive' } },
          select: { id: true, name: true },
          take: 10,
        }),
        prisma.cheque.findMany({
          where: { chequeNo: { contains: q, mode: 'insensitive' } },
          select: { id: true, chequeNo: true },
          take: 10,
        }),
        prisma.department.findMany({
          where: { name: { contains: q, mode: 'insensitive' } },
          select: { id: true, name: true },
          take: 10,
        }),
        prisma.user.findMany({
          where: { name: { contains: q, mode: 'insensitive' } },
          select: { id: true, name: true, email: true, role: true },
          take: 10,
        }),
        prisma.serviceProvider.findMany({
          where: { name: { contains: q, mode: 'insensitive' } },
          select: { id: true, name: true },
          take: 10,
        }),
        prisma.employeeRepository.findMany({
          where: {
            OR: [
              { applicantName: { contains: q, mode: 'insensitive' } },
              { employeeId: { contains: q, mode: 'insensitive' } },
              { companyName: { contains: q, mode: 'insensitive' } },
            ],
          },
          select: { id: true, employeeId: true, applicantName: true, companyName: true },
          take: 10,
        }),
      ]);
      return { students, cheques, departments, users, serviceProviders, employees };
    }
  );

  const studentMatches = students.map(emp => ({ type: 'student', id: emp.id, name: emp.name }));
  const chequeMatches = cheques.map(chq => ({ type: 'cheque', id: chq.id, name: chq.chequeNo }));
  const departmentMatches = departments.map(dept => ({
    type: 'department',
    id: dept.id,
    name: dept.name,
  }));
  const userMatches = users.map(u => ({
    type: 'user',
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
  }));
  const serviceProviderMatches = serviceProviders.map(sp => ({
    type: 'serviceProvider',
    id: sp.id,
    name: sp.name,
  }));
  const employeeMatches = employees.map(emp => ({
    type: 'employee',
    id: emp.id,
    name: `${emp.applicantName} (${emp.employeeId})`,
    employeeId: emp.employeeId,
    companyName: emp.companyName,
  }));

  res
    .status(200)
    .json([
      ...menuMatches,
      ...studentMatches,
      ...chequeMatches,
      ...departmentMatches,
      ...userMatches,
      ...serviceProviderMatches,
      ...employeeMatches,
    ]);
}