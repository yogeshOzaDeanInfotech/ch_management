import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { generateStudentId } from '../../../lib/utils';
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
        const { departmentId, search, sortBy = 'name', sortOrder = 'asc' } = req.query;
        const { page, pageSize, skip, take } = getPaginationParams(req.query);

        const whereClause = {};
        if (departmentId) whereClause.departmentId = departmentId;
        if (search) {
          whereClause.OR = [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { mobile: { contains: search, mode: 'insensitive' } },
          ];
        }

        const cacheKey = cacheKeyFromRequest(req, `students:${page}:${pageSize}:${sortBy}:${sortOrder}`);
        const result = await cache.wrap(cacheKey, 15000, async () => {
          const [totalCount, students] = await prisma.$transaction([
            prisma.student.count({ where: whereClause }),
            prisma.student.findMany({
              where: whereClause,
              select: {
                id: true,
                studentId: true,
                name: true,
                mobile: true,
                email: true,
                doj: true,
                skills: true,
                offerCtc: true,
                qualification: true,
                post: true,
                avatarUrl: true,
                departmentId: true,
                createdAt: true,
                updatedAt: true,
                department: { select: { id: true, name: true } },
              },
              orderBy: { [sortBy]: sortOrder },
              skip,
              take,
            }),
          ]);

          return { students, pagination: buildPaginationMeta(totalCount, page, pageSize) };
        });

        res.status(200).json(result);
      } catch (error) {
        console.error('Error fetching students:', error);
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

        const studentId = await generateStudentId();

        // Prepare data object, only including non-empty values for unique fields
        const studentData = {
          studentId,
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
        }
        if (aadhar && typeof aadhar === 'string' && aadhar.trim()) {
          studentData.aadhar = aadhar.trim();
        }
        if (pan && typeof pan === 'string' && pan.trim()) {
          studentData.pan = pan.trim();
        }

        // Check for duplicates manually
        const duplicateChecks = [];

        if (studentData.email) {
          duplicateChecks.push(
            prisma.student.findFirst({
              where: { email: studentData.email },
            })
          );
        }

        if (studentData.mobile) {
          duplicateChecks.push(
            prisma.student.findFirst({
              where: { mobile: studentData.mobile },
            })
          );
        }

        if (studentData.aadhar) {
          duplicateChecks.push(
            prisma.student.findFirst({
              where: { aadhar: studentData.aadhar },
            })
          );
        }

        if (studentData.pan) {
          duplicateChecks.push(
            prisma.student.findFirst({
              where: { pan: studentData.pan },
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

        const student = await prisma.student.create({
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

        // ✅ audit log
        await createAuditLog(
          session.user.id,
          AUDIT_ACTIONS.CREATE,
          ENTITY_TYPES.STUDENT,
          student.id,
          {
            name: student.name,
            department: department.name,
          }
        );

        res.status(201).json(student);
      } catch (error) {
        console.error('Error creating student:', error, 'code:', error.code, 'meta:', error.meta);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    default:
      res.setHeader('Allow', ['GET', 'POST']);
      res.status(405).end(`Method ${method} Not Allowed`);
  }
}
