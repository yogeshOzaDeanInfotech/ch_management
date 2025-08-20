import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { generateStudentId } from '../../../lib/utils';
import { createAuditLog, AUDIT_ACTIONS, ENTITY_TYPES } from '../../../lib/audit';
import { 
  getPaginationParams, 
  buildPaginationMeta, 
  paginatedResponse,
  getSortingParams 
} from '../../../lib/pagination';
import { CacheKeys, CacheInvalidation, withCache } from '../../../lib/cache';
import { ApiResponse, asyncHandler, withPerformanceMonitoring } from '../../../lib/response';

async function handler(req, res, isForCache = false) {
  const session = await getServerSession(req, res, authOptions);

  if (!session) {
    if (isForCache) throw new Error('Unauthorized');
    return res.status(401).json(ApiResponse.unauthorized());
  }

  const { method } = req;

  switch (method) {
    case 'GET':
      return handleGet(req, res, isForCache);
    case 'POST':
      return handlePost(req, res, session);
    default:
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json(
        ApiResponse.error(`Method ${method} Not Allowed`, 'METHOD_NOT_ALLOWED', 405)
      );
  }
}

async function handleGet(req, res, isForCache) {
  const { departmentId, search, skills, email, mobile } = req.query;
  const { page, pageSize, skip, take } = getPaginationParams(req.query);
  const orderBy = getSortingParams(req.query, { name: 'asc' });

  // Build where clause
  const whereClause = {};
  
  if (departmentId) {
    whereClause.departmentId = departmentId;
  }

  // Search functionality
  if (search) {
    whereClause.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { mobile: { contains: search, mode: 'insensitive' } },
      { studentId: { contains: search, mode: 'insensitive' } },
    ];
  }

  // Additional filters
  if (skills) {
    whereClause.skills = { contains: skills, mode: 'insensitive' };
  }
  if (email) {
    whereClause.email = { contains: email, mode: 'insensitive' };
  }
  if (mobile) {
    whereClause.mobile = { contains: mobile, mode: 'insensitive' };
  }

  // Execute queries in parallel for better performance
  const [students, totalCount] = await Promise.all([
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
        avatarUrl: true,
        department: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            cheques: true,
          },
        },
        cheques: {
          select: {
            status: true,
            amount: true,
          },
          take: 5, // Only get recent 5 cheques for summary
          orderBy: {
            issueDate: 'desc',
          },
        },
      },
      orderBy,
      skip,
      take,
    }),
    prisma.student.count({ where: whereClause }),
  ]);

  // Transform data to include computed fields
  const transformedStudents = students.map(student => {
    const totalChequeAmount = student.cheques.reduce((sum, cheque) => sum + cheque.amount, 0);
    const chequeStatusSummary = student.cheques.reduce((acc, cheque) => {
      acc[cheque.status] = (acc[cheque.status] || 0) + 1;
      return acc;
    }, {});

    return {
      ...student,
      totalChequeAmount,
      chequeStatusSummary,
      totalCheques: student._count.cheques,
    };
  });

  const pagination = buildPaginationMeta(totalCount, page, pageSize);
  const response = paginatedResponse(transformedStudents, pagination);

  if (isForCache) {
    return response;
  }

  return res.status(200).json(ApiResponse.success(
    response.data,
    'Students fetched successfully',
    { pagination: response.pagination }
  ));
}

async function handlePost(req, res, session) {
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

  // Validation
  if (!name || !departmentId) {
    return res.status(400).json(
      ApiResponse.validationError({
        name: !name ? 'Name is required' : undefined,
        departmentId: !departmentId ? 'Department is required' : undefined,
      })
    );
  }

  // Check department exists
  const department = await prisma.department.findUnique({
    where: { id: departmentId },
  });

  if (!department) {
    return res.status(400).json(
      ApiResponse.validationError({
        departmentId: 'Department not found',
      })
    );
  }

  const studentId = await generateStudentId();

  // Prepare data object
  const studentData = {
    studentId,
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

  // Add unique fields only if provided
  if (email && email.trim()) {
    studentData.email = email.trim();
  }
  if (aadhar && aadhar.trim()) {
    studentData.aadhar = aadhar.trim();
  }
  if (pan && pan.trim()) {
    studentData.pan = pan.trim();
  }

  // Check for duplicates in parallel
  const duplicateChecks = await Promise.all([
    studentData.email ? prisma.student.findFirst({ where: { email: studentData.email } }) : null,
    studentData.aadhar ? prisma.student.findFirst({ where: { aadhar: studentData.aadhar } }) : null,
    studentData.pan ? prisma.student.findFirst({ where: { pan: studentData.pan } }) : null,
  ]);

  const [emailDuplicate, aadharDuplicate, panDuplicate] = duplicateChecks;

  if (emailDuplicate) {
    return res.status(400).json(
      ApiResponse.validationError({ email: 'Email already exists' })
    );
  }
  if (aadharDuplicate) {
    return res.status(400).json(
      ApiResponse.validationError({ aadhar: 'Aadhaar number already exists' })
    );
  }
  if (panDuplicate) {
    return res.status(400).json(
      ApiResponse.validationError({ pan: 'PAN number already exists' })
    );
  }

  // Create student and audit log in transaction
  const result = await prisma.$transaction(async (tx) => {
    const student = await tx.student.create({
      data: studentData,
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

    return student;
  });

  // Invalidate cache
  CacheInvalidation.student();

  res.status(201).json(
    ApiResponse.success(result, 'Student created successfully')
  );
}

// Export with cache and performance monitoring
export default asyncHandler(
  withPerformanceMonitoring(
    withCache(handler, (req) => CacheKeys.students(req.query), 60), // 1 minute cache
    'Students API'
  )
);