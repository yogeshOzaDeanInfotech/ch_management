import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { createAuditLog, AUDIT_ACTIONS, ENTITY_TYPES } from '../../../lib/audit';

export default async function handler(req, res) {
  const session = await getServerSession(req, res, authOptions);

  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: 'Service provider ID is required' });
  }

  switch (req.method) {
    case 'GET':
      try {
        const serviceProvider = await prisma.serviceProvider.findUnique({
          where: { id },
        });

        if (!serviceProvider) {
          return res.status(404).json({ error: 'Service provider not found' });
        }

        res.status(200).json(serviceProvider);
      } catch (error) {
        console.error('Error fetching service provider:', error);
        res.status(500).json({ error: 'Failed to fetch service provider' });
      }
      break;

    case 'PUT':
      try {
        const { name, description, note } = req.body;

        if (!name) {
          return res.status(400).json({ error: 'Name is required' });
        }

        const existingProvider = await prisma.serviceProvider.findUnique({
          where: { id },
        });

        if (!existingProvider) {
          return res.status(404).json({ error: 'Service provider not found' });
        }

        const serviceProvider = await prisma.serviceProvider.update({
          where: { id },
          data: {
            name,
            description,
            note,
          },
        });

        // Create audit log
        await createAuditLog(
          session.user.id,
          AUDIT_ACTIONS.UPDATE,
          ENTITY_TYPES.SERVICE_PROVIDER,
          serviceProvider.id,
          {
            name: serviceProvider.name,
            description: serviceProvider.description,
            action: 'Updated service provider',
          }
        );

        res.status(200).json(serviceProvider);
      } catch (error) {
        console.error('Error updating service provider:', error);
        if (error.code === 'P2002') {
          res.status(400).json({ error: 'Service provider with this name already exists' });
        } else {
          res.status(500).json({ error: 'Failed to update service provider' });
        }
      }
      break;

    case 'DELETE':
      try {
        const existingProvider = await prisma.serviceProvider.findUnique({
          where: { id },
        });

        if (!existingProvider) {
          return res.status(404).json({ error: 'Service provider not found' });
        }

        await prisma.serviceProvider.delete({
          where: { id },
        });

        // Create audit log
        await createAuditLog(
          session.user.id,
          AUDIT_ACTIONS.DELETE,
          ENTITY_TYPES.SERVICE_PROVIDER,
          id,
          {
            name: existingProvider.name,
            description: existingProvider.description,
            action: 'Deleted service provider',
          }
        );

        res.status(200).json({ message: 'Service provider deleted successfully' });
      } catch (error) {
        console.error('Error deleting service provider:', error);
        res.status(500).json({ error: 'Failed to delete service provider' });
      }
      break;

    default:
      res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
      res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}
