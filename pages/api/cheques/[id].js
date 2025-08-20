import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { createAuditLog, AUDIT_ACTIONS, ENTITY_TYPES } from '../../../lib/audit';

export default async function handler(req, res) {
  const session = await getServerSession(req, res, authOptions);

  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { method } = req;
  const { id } = req.query;

  switch (method) {
    case 'GET':
      try {
        const cheque = await prisma.cheque.findUnique({
          where: { id },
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

        if (!cheque) {
          return res.status(404).json({ error: 'Cheque not found' });
        }

        res.status(200).json(cheque);
      } catch (error) {
        console.error('Error fetching cheque:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    case 'PUT':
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

        const existingCheque = await prisma.cheque.findUnique({
          where: { id },
          include: {
            allocatedStudent: {
              include: {
                department: true,
              },
            },
          },
        });

        if (!existingCheque) {
          return res.status(404).json({ error: 'Cheque not found' });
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

        // Only allow user to update chequeNo, amount, and issueDate
        let updateData;
        if (session.user.role === 'user') {
          updateData = {
            chequeNo: chequeNo.trim(),
            amount: parseFloat(amount),
            issueDate: new Date(issueDate),
          };
        } else {
          updateData = {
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
          };
        }

        const cheque = await prisma.cheque.update({
          where: { id },
          data: updateData,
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
          AUDIT_ACTIONS.UPDATE,
          ENTITY_TYPES.CHEQUE,
          cheque.id,
          {
            chequeNo: cheque.chequeNo,
            oldStatus: existingCheque.status,
            newStatus: cheque.status,
            oldStudent: existingCheque.allocatedStudent.name,
            newStudent: student.name,
          }
        );

        res.status(200).json(cheque);
      } catch (error) {
        console.error('Error updating cheque:', error);
        if (error.code === 'P2002') {
          res.status(400).json({
            error: 'Cheque number already exists',
          });
        } else {
          res.status(500).json({ error: 'Internal server error' });
        }
      }
      break;

    case 'DELETE':
      try {
        const existingCheque = await prisma.cheque.findUnique({
          where: { id },
          include: {
            allocatedStudent: {
              include: {
                department: true,
              },
            },
          },
        });

        if (!existingCheque) {
          return res.status(404).json({ error: 'Cheque not found' });
        }

        await prisma.cheque.delete({
          where: { id },
        });

        // Create audit log
        await createAuditLog(session.user.id, AUDIT_ACTIONS.DELETE, ENTITY_TYPES.CHEQUE, id, {
          chequeNo: existingCheque.chequeNo,
          amount: existingCheque.amount,
          student: existingCheque.allocatedStudent.name,
          department: existingCheque.allocatedStudent.department.name,
        });

        res.status(200).json({
          message: 'Cheque deleted successfully',
        });
      } catch (error) {
        console.error('Error deleting cheque:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    default:
      res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
      res.status(405).end(`Method ${method} Not Allowed`);
  }
}
