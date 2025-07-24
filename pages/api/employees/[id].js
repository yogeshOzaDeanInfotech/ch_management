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

        // Only include unique fields if they have non-empty string values
        if (email && typeof email === 'string' && email.trim()) {
          employeeData.email = email.trim();
        }
        if (aadhar && typeof aadhar === 'string' && aadhar.trim()) {
          employeeData.aadhar = aadhar.trim();
        }
        if (pan && typeof pan === 'string' && pan.trim()) {
          employeeData.pan = pan.trim();
        }

        // Check for duplicates manually (excluding current employee)
        const duplicateChecks = [];

        if (employeeData.email) {
          duplicateChecks.push(
            prisma.employee.findFirst({
              where: {
                email: employeeData.email,
                id: { not: id },
              },
            })
          );
        }

        if (employeeData.aadhar) {
          duplicateChecks.push(
            prisma.employee.findFirst({
              where: {
                aadhar: employeeData.aadhar,
                id: { not: id },
              },
            })
          );
        }

        if (employeeData.pan) {
          duplicateChecks.push(
            prisma.employee.findFirst({
              where: {
                pan: employeeData.pan,
                id: { not: id },
              },
            })
          );
        }

        const duplicates = await Promise.all(duplicateChecks);

        for (let i = 0; i < duplicates.length; i++) {
          if (duplicates[i]) {
            if (employeeData.email && duplicates[i].email === employeeData.email) {
              return res.status(400).json({
                error: 'Employee with this email already exists. Please use a different email.',
              });
            }
            if (employeeData.aadhar && duplicates[i].aadhar === employeeData.aadhar) {
              return res.status(400).json({
                error:
                  'Employee with this Aadhaar number already exists. Please use a different Aadhaar number.',
              });
            }
            if (employeeData.pan && duplicates[i].pan === employeeData.pan) {
              return res.status(400).json({
                error:
                  'Employee with this PAN number already exists. Please use a different PAN number.',
              });
            }
          }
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
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    case 'DELETE':
      // Only admin can delete employees
      if (session.user.role !== 'admin') {
        return res.status(403).json({ error: 'Forbidden: Only admin can delete employees' });
      }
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
