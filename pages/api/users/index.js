import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import bcrypt from 'bcryptjs';
import { getPaginationParams, buildPaginationMeta, ensureSortParams } from '../../../lib/api-helpers';

export default async function handler(req, res) {
  const session = await getServerSession(req, res, authOptions);

  if (!session || session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const { method } = req;

  switch (method) {
    case 'GET': {
      const { search } = req.query;
      const { page, pageSize, skip, take } = getPaginationParams(req.query);
      const { sortBy, sortOrder } = ensureSortParams(
        req.query.sortBy || 'createdAt',
        req.query.sortOrder || 'desc',
        ['name', 'email', 'createdAt', 'updatedAt'],
        'createdAt'
      );

      const whereClause = { role: 'user' };
      if (search) {
        whereClause.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [totalCount, users] = await prisma.$transaction([
        prisma.user.count({ where: whereClause }),
        prisma.user.findMany({
          where: whereClause,
          select: { id: true, name: true, email: true, role: true, createdAt: true, updatedAt: true },
          orderBy: { [sortBy]: sortOrder },
          skip,
          take,
        }),
      ]);

      return res.status(200).json({ users, pagination: buildPaginationMeta(totalCount, page, pageSize) });
    }
    case 'POST': {
      const { name, email, password } = req.body;
      if (!name || !email || !password) {
        return res.status(400).json({ error: 'Name, email, and password are required' });
      }
      // Prevent creating admin accounts
      const role = 'user';
      const hashedPassword = await bcrypt.hash(password, 10);
      try {
        const user = await prisma.user.create({
          data: { name, email, password: hashedPassword, role },
        });
        return res
          .status(201)
          .json({ id: user.id, name: user.name, email: user.email, role: user.role });
      } catch (error) {
        if (error.code === 'P2002') {
          return res.status(400).json({ error: 'Email already exists' });
        }
        return res.status(500).json({ error: 'Failed to create user' });
      }
    }
    case 'PUT': {
      const { id, name, email, password } = req.body;
      if (!id) return res.status(400).json({ error: 'User ID is required' });
      // Only allow update for user-role accounts
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user || user.role !== 'user') return res.status(404).json({ error: 'User not found' });
      const updateData = { name, email };
      if (password) updateData.password = await bcrypt.hash(password, 10);
      try {
        const updated = await prisma.user.update({ where: { id }, data: updateData });
        return res
          .status(200)
          .json({ id: updated.id, name: updated.name, email: updated.email, role: updated.role });
      } catch (error) {
        if (error.code === 'P2002') {
          return res.status(400).json({ error: 'Email already exists' });
        }
        return res.status(500).json({ error: 'Failed to update user' });
      }
    }
    case 'DELETE': {
      const { id } = req.body;
      if (!id) return res.status(400).json({ error: 'User ID is required' });
      // Only allow delete for user-role accounts
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user || user.role !== 'user') return res.status(404).json({ error: 'User not found' });
      await prisma.user.delete({ where: { id } });
      return res.status(200).json({ message: 'User deleted' });
    }
    default:
      res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
      res.status(405).end(`Method ${method} Not Allowed`);
  }
}
