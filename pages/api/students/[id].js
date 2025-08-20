import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { createAuditLog, AUDIT_ACTIONS, ENTITY_TYPES } from '../../../lib/audit';
import { CacheKeys, CacheInvalidation, withCache } from '../../../lib/cache';
import { ApiResponse, asyncHandler, withPerformanceMonitoring } from '../../../lib/response';

async function handler(req, res, isForCache = false) {
  const session = await getServerSession(req, res, authOptions);

  if (!session) {
    if (isForCache) throw new Error('Unauthorized');
    return res.status(401).json(ApiResponse.unauthorized());
  }

  const { method } = req;
  const { id } = req.query;

  if (!id) {
    return res.status(400).json(
      ApiResponse.validationError({ id: 'Student ID is required' })
    );
  }

  switch (method) {
    case 'GET':
      return handleGet(req, res, id, isForCache);
    case 'PUT':
      return handlePut(req, res, id, session);
    case 'DELETE':
      return handleDelete(req, res, id, session);
    default:
      res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
      return res.status(405).json(
        ApiResponse.error(`Method ${method} Not Allowed`, 'METHOD_NOT_ALLOWED', 405)
      );
  }
}

async function handleGet(req, res, id, isForCache) {
  const student = await prisma.student.findUnique({
    where: { id },
    select: {
      id: true,
      studentId: true,
      name: true,
      mobile: true,
      email: true,
      doj: true,
      skills: true,
      aadhar: true,
      pan: true,
      offerCtc: true,
      qualification: true,
      avatarUrl: true,
      aadharFileUrl: true,
      panFileUrl: true,
      otherFiles: true,
      post: true,
      address: true,
      contact: true,
      guardianName: true,
      postalCode: true,
      references: true,
      createdAt: true,
      updatedAt: true,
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
          amount: true,
          issueDate: true,
          status: true,
          serviceProvider: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: {
          issueDate: 'desc',
        },
      },
    },
  });

  if (!student) {
    if (isForCache) throw new Error('Student not found');
    return res.status(404).json(ApiResponse.notFound('Student'));
  }

  // Add computed fields
  const totalChequeAmount = student.cheques.reduce((sum, cheque) => sum + cheque.amount, 0);
  const chequesByStatus = student.cheques.reduce((acc, cheque) => {
    acc[cheque.status] = (acc[cheque.status] || 0) + 1;
    return acc;
  }, {});

  const enrichedStudent = {
    ...student,
    statistics: {
      totalCheques: student.cheques.length,
      totalChequeAmount,
      chequesByStatus,
    },
  };

  if (isForCache) {
    return enrichedStudent;
  }

  return res.status(200).json(
    ApiResponse.success(enrichedStudent, 'Student fetched successfully')
  );
}

async function handlePut(req, res, id, session) {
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

  // Check if student exists
  const existingStudent = await prisma.student.findUnique({
    where: { id },
    include: { department: true },
  });

  if (!existingStudent) {
    return res.status(404).json(ApiResponse.notFound('Student'));
  }

  // Prepare update data
  const updateData = {};
  
  // Only update provided fields
  if (name !== undefined) updateData.name = name.trim();
  if (mobile !== undefined) updateData.mobile = mobile || null;
  if (doj !== undefined) updateData.doj = doj ? new Date(doj) : null;
  if (skills !== undefined) updateData.skills = skills || null;
  if (offerCtc !== undefined) updateData.offerCtc = offerCtc ? parseFloat(offerCtc) : null;
  if (qualification !== undefined) updateData.qualification = qualification || null;
  if (avatarUrl !== undefined) updateData.avatarUrl = avatarUrl || null;
  if (aadharFileUrl !== undefined) updateData.aadharFileUrl = aadharFileUrl || null;
  if (panFileUrl !== undefined) updateData.panFileUrl = panFileUrl || null;
  if (otherFiles !== undefined) updateData.otherFiles = otherFiles || null;
  if (post !== undefined) updateData.post = post || null;
  if (address !== undefined) updateData.address = address || null;
  if (contact !== undefined) updateData.contact = contact || null;
  if (guardianName !== undefined) updateData.guardianName = guardianName || null;
  if (postalCode !== undefined) updateData.postalCode = postalCode || null;
  if (references !== undefined) updateData.references = references || null;

  // Handle unique fields
  if (email !== undefined && email !== existingStudent.email) {
    updateData.email = email ? email.trim() : null;
    if (updateData.email) {
      const emailExists = await prisma.student.findFirst({
        where: { email: updateData.email, NOT: { id } },
      });
      if (emailExists) {
        return res.status(400).json(
          ApiResponse.validationError({ email: 'Email already exists' })
        );
      }
    }
  }

  if (aadhar !== undefined && aadhar !== existingStudent.aadhar) {
    updateData.aadhar = aadhar ? aadhar.trim() : null;
    if (updateData.aadhar) {
      const aadharExists = await prisma.student.findFirst({
        where: { aadhar: updateData.aadhar, NOT: { id } },
      });
      if (aadharExists) {
        return res.status(400).json(
          ApiResponse.validationError({ aadhar: 'Aadhaar number already exists' })
        );
      }
    }
  }

  if (pan !== undefined && pan !== existingStudent.pan) {
    updateData.pan = pan ? pan.trim() : null;
    if (updateData.pan) {
      const panExists = await prisma.student.findFirst({
        where: { pan: updateData.pan, NOT: { id } },
      });
      if (panExists) {
        return res.status(400).json(
          ApiResponse.validationError({ pan: 'PAN number already exists' })
        );
      }
    }
  }

  // Handle department change
  if (departmentId && departmentId !== existingStudent.departmentId) {
    const department = await prisma.department.findUnique({
      where: { id: departmentId },
    });
    if (!department) {
      return res.status(400).json(
        ApiResponse.validationError({ departmentId: 'Department not found' })
      );
    }
    updateData.departmentId = departmentId;
  }

  // Update student and create audit log in transaction
  const result = await prisma.$transaction(async (tx) => {
    const student = await tx.student.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        studentId: true,
        name: true,
        email: true,
        mobile: true,
        department: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Create audit log
    const changes = [];
    Object.keys(updateData).forEach(key => {
      if (updateData[key] !== existingStudent[key]) {
        changes.push(`${key}: ${existingStudent[key]} → ${updateData[key]}`);
      }
    });

    await createAuditLog(
      session.user.id,
      AUDIT_ACTIONS.UPDATE,
      ENTITY_TYPES.STUDENT,
      student.id,
      {
        name: student.name,
        changes: changes.join(', '),
      }
    );

    return student;
  });

  // Invalidate cache
  CacheInvalidation.student(id);

  res.status(200).json(
    ApiResponse.success(result, 'Student updated successfully')
  );
}

async function handleDelete(req, res, id, session) {
  // Check if student exists and has no cheques
  const student = await prisma.student.findUnique({
    where: { id },
    include: {
      department: true,
      _count: {
        select: { cheques: true },
      },
    },
  });

  if (!student) {
    return res.status(404).json(ApiResponse.notFound('Student'));
  }

  if (student._count.cheques > 0) {
    return res.status(400).json(
      ApiResponse.error(
        'Cannot delete student with associated cheques',
        'CONSTRAINT_VIOLATION',
        400
      )
    );
  }

  // Delete student and create audit log in transaction
  await prisma.$transaction(async (tx) => {
    await tx.student.delete({
      where: { id },
    });

    await createAuditLog(
      session.user.id,
      AUDIT_ACTIONS.DELETE,
      ENTITY_TYPES.STUDENT,
      id,
      {
        name: student.name,
        department: student.department.name,
      }
    );
  });

  // Invalidate cache
  CacheInvalidation.student(id);

  res.status(200).json(
    ApiResponse.success(null, 'Student deleted successfully')
  );
}

// Export with cache and performance monitoring
export default asyncHandler(
  withPerformanceMonitoring(
    withCache(
      handler,
      (req) => req.method === 'GET' ? CacheKeys.student(req.query.id) : null,
      300 // 5 minutes cache for individual students
    ),
    'Student Detail API'
  )
);