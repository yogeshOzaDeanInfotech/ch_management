import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { getPaginationParams, buildPaginationMeta } from '../../../lib/api-helpers';
import { cache, cacheKeyFromRequest } from '../../../lib/cache';

export default async function handler(req, res) {
  const session = await getServerSession(req, res, authOptions);

  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  try {
    const { search, action, entityType } = req.query;
    const { page, pageSize, skip, take } = getPaginationParams(req.query);

    const whereClause = {};
    if (session.user.role !== 'admin') whereClause.adminId = session.user.id;
    if (action && action !== 'all') whereClause.action = action;
    if (entityType && entityType !== 'all') whereClause.entityType = entityType;
    if (search) {
      whereClause.OR = [
        { details: { contains: search, mode: 'insensitive' } },
      ];
    }

    const cacheKey = cacheKeyFromRequest(req, `logs:${page}:${pageSize}:${action}:${entityType}`);
    const result = await cache.wrap(cacheKey, 10000, async () => {
      const [totalCount, activityLogs] = await prisma.$transaction([
        prisma.auditLog.count({ where: whereClause }),
        prisma.auditLog.findMany({
          where: whereClause,
          select: {
            id: true,
            adminId: true,
            action: true,
            entityType: true,
            entityId: true,
            timestamp: true,
            details: true,
            admin: { select: { id: true, name: true, email: true } },
          },
          orderBy: { timestamp: 'desc' },
          skip,
          take,
        }),
      ]);
      return { activityLogs, pagination: buildPaginationMeta(totalCount, page, pageSize) };
    });

    res.status(200).json(result);
  } catch (error) {
    console.error('Error fetching activity logs:', error);
    res.status(500).json({ error: 'Failed to fetch activity logs' });
  }
}
