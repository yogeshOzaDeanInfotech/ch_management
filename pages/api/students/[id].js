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
        const student = await prisma.student.findUnique({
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

        if (!student) {
          return res.status(404).json({ error: 'Student not found' });
        }

        res.status(200).json(student);
      } catch (error) {
        console.error('Error fetching student:', error);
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

        const existingStudent = await prisma.student.findUnique({
          where: { id },
          include: {
            department: true,
          },
        });

        if (!existingStudent) {
          return res.status(404).json({ error: 'Student not found' });
        }

        // Check if department exists
        const department = await prisma.department.findUnique({
          where: { id: departmentId },
        });

        if (!department) {
          return res.status(400).json({ error: 'Department not found' });
        }

        // Prepare data object, only including non-empty values for unique fields
        const studentData = {
          name: name.trim(),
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
          studentData.email = email.trim();
        }
        if (mobile && typeof mobile === 'string' && mobile.trim()) {
          studentData.mobile = mobile.trim();
        } else if (mobile === '' || mobile === null || mobile === undefined) {
          studentData.mobile = null;
        }
        if (aadhar && typeof aadhar === 'string' && aadhar.trim()) {
          studentData.aadhar = aadhar.trim();
        }
        if (pan && typeof pan === 'string' && pan.trim()) {
          studentData.pan = pan.trim();
        }

        // Check for duplicates manually (excluding current student)
        const duplicateChecks = [];

        if (studentData.email) {
          duplicateChecks.push(
            prisma.student.findFirst({
              where: {
                email: studentData.email,
                id: { not: id },
              },
            })
          );
        }

        if (studentData.mobile) {
          duplicateChecks.push(
            prisma.student.findFirst({
              where: {
                mobile: studentData.mobile,
                id: { not: id },
              },
            })
          );
        }

        if (studentData.aadhar) {
          duplicateChecks.push(
            prisma.student.findFirst({
              where: {
                aadhar: studentData.aadhar,
                id: { not: id },
              },
            })
          );
        }

        if (studentData.pan) {
          duplicateChecks.push(
            prisma.student.findFirst({
              where: {
                pan: studentData.pan,
                id: { not: id },
              },
            })
          );
        }

        const duplicates = await Promise.all(duplicateChecks);

        for (let i = 0; i < duplicates.length; i++) {
          if (duplicates[i]) {
            if (studentData.email && duplicates[i].email === studentData.email) {
              return res.status(400).json({
                error: 'Student with this email already exists. Please use a different email.',
              });
            }
            if (studentData.mobile && duplicates[i].mobile === studentData.mobile) {
              return res.status(400).json({
                error: 'Student with this phone number already exists. Please use a different phone number.',
              });
            }
            if (studentData.aadhar && duplicates[i].aadhar === studentData.aadhar) {
              return res.status(400).json({
                error:
                  'Student with this Aadhaar number already exists. Please use a different Aadhaar number.',
              });
            }
            if (studentData.pan && duplicates[i].pan === studentData.pan) {
              return res.status(400).json({
                error:
                  'Student with this PAN number already exists. Please use a different PAN number.',
              });
            }
          }
        }

        const student = await prisma.student.update({
          where: { id },
          data: studentData,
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
          ENTITY_TYPES.STUDENT,
          student.id,
          {
            name: student.name,
            oldDepartment: existingStudent.department.name,
            newDepartment: department.name,
          }
        );

        res.status(200).json(student);
      } catch (error) {
        console.error('Error updating student:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    case 'DELETE':
      // Only admin can delete students
      if (session.user.role !== 'admin') {
        return res.status(403).json({ error: 'Forbidden: Only admin can delete students' });
      }
      try {
        const existingStudent = await prisma.student.findUnique({
          where: { id },
          include: {
            department: true,
            cheques: true,
          },
        });

        if (!existingStudent) {
          return res.status(404).json({ error: 'Student not found' });
        }

        if (existingStudent.cheques.length > 0) {
          return res.status(400).json({
            error:
              'Cannot delete student with assigned cheques. Please reassign or remove cheques first.',
          });
        }

        await prisma.student.delete({
          where: { id },
        });

        // Create audit log
        await createAuditLog(session.user.id, AUDIT_ACTIONS.DELETE, ENTITY_TYPES.STUDENT, id, {
          name: existingStudent.name,
          department: existingStudent.department.name,
        });

        res.status(200).json({
          message: 'Student deleted successfully',
        });
      } catch (error) {
        console.error('Error deleting student:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    default:
      res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
      res.status(405).end(`Method ${method} Not Allowed`);
  }
}
