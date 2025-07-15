import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { generateEmployeeId } from '../../../lib/utils';
import { createAuditLog, AUDIT_ACTIONS, ENTITY_TYPES } from '../../../lib/audit';

export default async function handler(req, res) {
  const session = await getServerSession(req, res, authOptions);

  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { method } = req;

  switch (method) {
    case 'GET':
      try {
        const { departmentId } = req.query;

        const whereClause = departmentId ? { departmentId } : {};

        const employees = await prisma.employee.findMany({
          where: whereClause,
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
              },
            },
          },
          orderBy: {
            name: 'asc',
          },
        });

        res.status(200).json(employees);
      } catch (error) {
        console.error('Error fetching employees:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    case 'POST':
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

        // ✅ With MongoDB ObjectId, just use string directly
        const department = await prisma.department.findUnique({
          where: { id: departmentId },
        });

        if (!department) {
          return res.status(400).json({ error: 'Department not found' });
        }

        const employeeId = await generateEmployeeId();

        // Prepare data object, only including non-empty values for unique fields
        const employeeData = {
          employeeId,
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

        // Check for duplicates manually
        const duplicateChecks = [];

        if (employeeData.email) {
          duplicateChecks.push(
            prisma.employee.findFirst({
              where: { email: employeeData.email },
            })
          );
        }

        if (employeeData.aadhar) {
          duplicateChecks.push(
            prisma.employee.findFirst({
              where: { aadhar: employeeData.aadhar },
            })
          );
        }

        if (employeeData.pan) {
          duplicateChecks.push(
            prisma.employee.findFirst({
              where: { pan: employeeData.pan },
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

        const employee = await prisma.employee.create({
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

        // ✅ audit log
        await createAuditLog(
          session.user.id,
          AUDIT_ACTIONS.CREATE,
          ENTITY_TYPES.EMPLOYEE,
          employee.id,
          {
            name: employee.name,
            department: department.name,
          }
        );

        res.status(201).json(employee);
      } catch (error) {
        console.error('Error creating employee:', error, 'code:', error.code, 'meta:', error.meta);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    default:
      res.setHeader('Allow', ['GET', 'POST']);
      res.status(405).end(`Method ${method} Not Allowed`);
  }
}
