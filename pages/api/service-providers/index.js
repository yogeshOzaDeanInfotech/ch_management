import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { createAuditLog, AUDIT_ACTIONS, ENTITY_TYPES } from '../../../lib/audit';

export default async function handler(req, res) {
  const session = await getServerSession(req, res, authOptions);

  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  switch (req.method) {
    case 'GET':
      try {
        const serviceProviders = await prisma.serviceProvider.findMany({
          include: {
            cheques: {
              where: {
                status: 'PASS',
              },
              select: {
                amount: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        });

        // Calculate amounts for each service provider
        const serviceProvidersWithAmounts = serviceProviders.map(provider => {
          const completedCheques = provider.cheques;
          const totalAmount = completedCheques.reduce((sum, cheque) => sum + cheque.amount, 0);
          const chequeCount = completedCheques.length;

          return {
            ...provider,
            totalAmount,
            chequeCount,
            cheques: undefined, // Remove the cheques array from response
          };
        });

        res.status(200).json(serviceProvidersWithAmounts);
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
