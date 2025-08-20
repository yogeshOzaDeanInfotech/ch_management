import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { createAuditLog, AUDIT_ACTIONS, ENTITY_TYPES } from '../../../lib/audit';
import { getPaginationParams, buildPaginationMeta } from '../../../lib/api-helpers';
import { cache, cacheKeyFromRequest } from '../../../lib/cache';

export default async function handler(req, res) {
  const session = await getServerSession(req, res, authOptions);

  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  switch (req.method) {
    case 'GET':
      try {
        const { search, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
        const { page, pageSize, skip, take } = getPaginationParams(req.query);

        const whereClause = {};
        if (search) {
          whereClause.OR = [{ name: { contains: search, mode: 'insensitive' } }];
        }

        const cacheKey = cacheKeyFromRequest(req, `serviceProviders:${page}:${pageSize}:${sortBy}:${sortOrder}`);
        const result = await cache.wrap(cacheKey, 15000, async () => {
          const [totalCount, providers] = await prisma.$transaction([
            prisma.serviceProvider.count({ where: whereClause }),
            prisma.serviceProvider.findMany({
              where: whereClause,
              select: {
                id: true,
                name: true,
                description: true,
                note: true,
                createdAt: true,
                updatedAt: true,
              },
              orderBy: { [sortBy]: sortOrder },
              skip,
              take,
            }),
          ]);

          // Compute aggregates for shown providers only
          const providerIds = providers.map(p => p.id);
          const totals = providerIds.length > 0 ? await prisma.cheque.groupBy({
            by: ['serviceProviderId'],
            where: { status: 'PASS', serviceProviderId: { in: providerIds } },
            _sum: { amount: true },
            _count: { id: true },
          }) : [];

          const totalsMap = new Map(totals.map(t => [t.serviceProviderId, t]));
          const serviceProviders = providers.map(p => {
            const t = totalsMap.get(p.id);
            return {
              ...p,
              totalAmount: t?._sum?.amount || 0,
              chequeCount: t?._count?.id || 0,
            };
          });

          return { serviceProviders, pagination: buildPaginationMeta(totalCount, page, pageSize) };
        });

        res.status(200).json(result);
      } catch (error) {
        console.error('Error fetching service providers:', error);
        res.status(500).json({ error: 'Failed to fetch service providers' });
      }
      break;

    case 'POST':
      try {
        const { name, description, note } = req.body;

        if (!name) {
          return res.status(400).json({ error: 'Name is required' });
        }

        const serviceProvider = await prisma.serviceProvider.create({
          data: {
            name,
            description,
            note,
          },
        });

        // Create audit log
        await createAuditLog(
          session.user.id,
          AUDIT_ACTIONS.CREATE,
          ENTITY_TYPES.SERVICE_PROVIDER,
          serviceProvider.id,
          {
            name: serviceProvider.name,
            description: serviceProvider.description,
          }
        );

        res.status(201).json(serviceProvider);
      } catch (error) {
        console.error('Error creating service provider:', error);
        if (error.code === 'P2002') {
          res.status(400).json({ error: 'Service provider with this name already exists' });
        } else {
          res.status(500).json({ error: 'Failed to create service provider' });
        }
      }
      break;

    default:
      res.setHeader('Allow', ['GET', 'POST']);
      res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}
