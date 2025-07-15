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
        const employee = await prisma.employee.findUnique({
          where: { id },
          include: {
            department: {
              select: {
                id: true,
                name: true,
              },
            },
            cheques: {
              select: {
                id: true,
                chequeNo: true,
                status: true,
                amount: true,
              },
            },
          },
        });

        if (!employee) {
          return res.status(404).json({ error: 'Employee not found' });
        }

        res.status(200).json(employee);
      } catch (error) {
        console.error('Error fetching employee:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    case 'PUT':
      try {
        const {
          name,
          mobile,
          email,
          doj,
          skills,
          aadhar,
          pan,
          offerCtc,
          qualification,
          post,
          address,
          contact,
          guardianName,
          postalCode,
          references,
          departmentId,
          avatarUrl,
          aadharFileUrl,
          panFileUrl,
          otherFiles,
        } = req.body;

        if (!name || !departmentId) {
          return res.status(400).json({ error: 'Name and department are required' });
        }

        const existingEmployee = await prisma.employee.findUnique({
          where: { id },
          include: {
            department: true,
          },
        });

        if (!existingEmployee) {
          return res.status(404).json({ error: 'Employee not found' });
        }

        // Check if department exists
        const department = await prisma.department.findUnique({
          where: { id: departmentId },
        });

        if (!department) {
          return res.status(400).json({ error: 'Department not found' });
        }

        // Prepare data object, only including non-empty values for unique fields
        const employeeData = {
          name: name.trim(),
          mobile: mobile || null,
          doj: doj ? new Date(doj) : null,
          skills: skills || null,
          offerCtc: offerCtc ? parseFloat(offerCtc) : null,
          qualification: qualification || null,
          avatarUrl: avatarUrl || null,
          aadharFileUrl: aadharFileUrl || null,
          panFileUrl: panFileUrl || null,
          otherFiles: otherFiles || null,
          post: post || null,
          address: address || null,
          contact: contact || null,
          guardianName: guardianName || null,
          postalCode: postalCode || null,
          references: references || null,
          departmentId,
        };

        // Only include unique fields if they have values
        if (email && email.trim()) {
          employeeData.email = email.trim();
        }
        if (aadhar && aadhar.trim()) {
          employeeData.aadhar = aadhar.trim();
        }
        if (pan && pan.trim()) {
          employeeData.pan = pan.trim();
        }

        const employee = await prisma.employee.update({
          where: { id },
          data: employeeData,
          include: {
            department: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        });

        // Create audit log
        await createAuditLog(
          session.user.id,
          AUDIT_ACTIONS.UPDATE,
          ENTITY_TYPES.EMPLOYEE,
          employee.id,
          {
            name: employee.name,
            oldDepartment: existingEmployee.department.name,
            newDepartment: department.name,
          }
        );

        res.status(200).json(employee);
      } catch (error) {
        console.error('Error updating employee:', error);
        if (error.code === 'P2002') {
          // Determine which field caused the unique constraint violation
          let fieldName = 'unknown field';
          if (error.meta?.target) {
            const target = error.meta.target;
            if (target.includes('email')) {
              fieldName = 'email';
            } else if (target.includes('aadhar')) {
              fieldName = 'Aadhaar number';
            } else if (target.includes('pan')) {
              fieldName = 'PAN number';
            }
          }
          res.status(400).json({
            error: `Employee with this ${fieldName} already exists. Please use a different ${fieldName}.`,
          });
        } else {
          res.status(500).json({ error: 'Internal server error' });
        }
      }
      break;

    case 'DELETE':
      try {
        const existingEmployee = await prisma.employee.findUnique({
          where: { id },
          include: {
            department: true,
            cheques: true,
          },
        });

        if (!existingEmployee) {
          return res.status(404).json({ error: 'Employee not found' });
        }

        if (existingEmployee.cheques.length > 0) {
          return res.status(400).json({
            error:
              'Cannot delete employee with assigned cheques. Please reassign or remove cheques first.',
          });
        }

        await prisma.employee.delete({
          where: { id },
        });

        // Create audit log
        await createAuditLog(session.user.id, AUDIT_ACTIONS.DELETE, ENTITY_TYPES.EMPLOYEE, id, {
          name: existingEmployee.name,
          department: existingEmployee.department.name,
        });

        res.status(200).json({
          message: 'Employee deleted successfully',
        });
      } catch (error) {
        console.error('Error deleting employee:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    default:
      res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
      res.status(405).end(`Method ${method} Not Allowed`);
  }
}
