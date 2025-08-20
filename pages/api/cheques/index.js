import { getServerSession } from 'next-auth/next';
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

  const { method } = req;

  switch (method) {
    case 'GET':
      try {
        const { studentId, status, departmentId, search } = req.query;
        const { page, pageSize, skip, take } = getPaginationParams(req.query);
        const { ensureSortParams } = await import('../../../lib/api-helpers.js');
        const { sortBy, sortOrder } = ensureSortParams(
          req.query.sortBy || 'issueDate',
          req.query.sortOrder || 'desc',
          ['chequeNo', 'issueDate', 'amount', 'status', 'createdAt', 'updatedAt'],
          'issueDate'
        );

        const whereClause = {};
        if (studentId) whereClause.allocatedStudentId = studentId;
        if (status) whereClause.status = status;
        if (departmentId) {
          whereClause.allocatedStudent = { departmentId };
        }
        if (search) {
          whereClause.OR = [{ chequeNo: { contains: search, mode: 'insensitive' } }];
        }

        const cacheKey = cacheKeyFromRequest(req, `cheques:${page}:${pageSize}:${sortBy}:${sortOrder}`);
        const result = await cache.wrap(cacheKey, 15000, async () => {
          const [totalCount, cheques] = await prisma.$transaction([
            prisma.cheque.count({ where: whereClause }),
            prisma.cheque.findMany({
              where: whereClause,
              select: {
                id: true,
                chequeNo: true,
                amount: true,
                issueDate: true,
                status: true,
                allocatedStudentId: true,
                serviceProviderId: true,
                allocatedStudent: {
                  select: {
                    id: true,
                    name: true,
                    department: { select: { id: true, name: true } },
                  },
                },
                serviceProvider: { select: { id: true, name: true, description: true } },
              },
              orderBy: { [sortBy]: sortOrder },
              skip,
              take,
            }),
          ]);

          return { cheques, pagination: buildPaginationMeta(totalCount, page, pageSize) };
        });

        res.status(200).json(result);
      } catch (error) {
        console.error('Error fetching cheques:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    case 'POST':
      try {
        const {
          chequeNo,
          amount,
          issueDate,
          status,
          allocatedStudentId,
          serviceProviderId,
          depositDate,
          rejectionReason,
          additionalNotes,
          imageUrl,
        } = req.body;

        if (!chequeNo || !amount || !issueDate || !allocatedStudentId) {
          return res.status(400).json({
            error: 'Cheque number, amount, issue date, and allocated student are required',
          });
        }

        // Check if student exists
        const student = await prisma.student.findUnique({
          where: { id: allocatedStudentId },
          include: {
            department: true,
          },
        });

        if (!student) {
          return res.status(400).json({ error: 'Student not found' });
        }

        const cheque = await prisma.cheque.create({
          data: {
            chequeNo: chequeNo.trim(),
            amount: parseFloat(amount),
            issueDate: new Date(issueDate),
            status: status || 'NEW',
            allocatedStudentId,
            serviceProviderId: serviceProviderId || null,
            depositDate: depositDate ? new Date(depositDate) : null,
            rejectionReason: rejectionReason || null,
            additionalNotes: additionalNotes || null,
            imageUrl,
          },
          include: {
            allocatedStudent: {
              select: {
                id: true,
                name: true,
                department: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
            serviceProvider: {
              select: {
                id: true,
                name: true,
                description: true,
              },
            },
          },
        });

        // Create audit log
        await createAuditLog(
          session.user.id,
          AUDIT_ACTIONS.CREATE,
          ENTITY_TYPES.CHEQUE,
          cheque.id,
          {
            chequeNo: cheque.chequeNo,
            amount: cheque.amount,
            student: student.name,
            department: student.department.name,
          }
        );

        res.status(201).json(cheque);
      } catch (error) {
        console.error('Error creating cheque:', error);
        if (error.code === 'P2002') {
          res.status(400).json({
            error: 'Cheque number already exists',
          });
        } else {
          res.status(500).json({ error: 'Internal server error' });
        }
      }
      break;

    default:
      res.setHeader('Allow', ['GET', 'POST']);
      res.status(405).end(`Method ${method} Not Allowed`);
  }
}
