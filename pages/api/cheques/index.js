import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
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
  const { 
    studentId, 
    status, 
    departmentId, 
    serviceProviderId,
    search,
    minAmount,
    maxAmount,
    startDate,
    endDate
  } = req.query;
  
  const { page, pageSize, skip, take } = getPaginationParams(req.query);
  const orderBy = getSortingParams(req.query, { issueDate: 'desc' });

  // Build where clause
  let whereClause = {};

  if (studentId) {
    whereClause.allocatedStudentId = studentId;
  }

  if (status) {
    whereClause.status = status;
  }

  if (serviceProviderId) {
    whereClause.serviceProviderId = serviceProviderId;
  }

  if (departmentId) {
    whereClause.allocatedStudent = {
      departmentId: departmentId,
    };
  }

  // Amount range filter
  if (minAmount || maxAmount) {
    whereClause.amount = {};
    if (minAmount) whereClause.amount.gte = parseFloat(minAmount);
    if (maxAmount) whereClause.amount.lte = parseFloat(maxAmount);
  }

  // Date range filter
  if (startDate || endDate) {
    whereClause.issueDate = {};
    if (startDate) whereClause.issueDate.gte = new Date(startDate);
    if (endDate) whereClause.issueDate.lte = new Date(endDate);
  }

  // Search functionality
  if (search) {
    whereClause.OR = [
      { chequeNo: { contains: search, mode: 'insensitive' } },
      { additionalNotes: { contains: search, mode: 'insensitive' } },
    ];
  }

  // Execute queries in parallel
  const [cheques, totalCount, aggregates] = await Promise.all([
    prisma.cheque.findMany({
      where: whereClause,
      select: {
        id: true,
        chequeNo: true,
        amount: true,
        issueDate: true,
        status: true,
        depositDate: true,
        rejectionReason: true,
        additionalNotes: true,
        imageUrl: true,
        createdAt: true,
        allocatedStudent: {
          select: {
            id: true,
            studentId: true,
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
          },
        },
      },
      orderBy,
      skip,
      take,
    }),
    prisma.cheque.count({ where: whereClause }),
    prisma.cheque.aggregate({
      where: whereClause,
      _sum: {
        amount: true,
      },
      _avg: {
        amount: true,
      },
    }),
  ]);

  // Get status counts
  const statusCounts = await prisma.cheque.groupBy({
    by: ['status'],
    where: whereClause,
    _count: {
      id: true,
    },
  });

  const statusSummary = statusCounts.reduce((acc, item) => {
    acc[item.status] = item._count.id;
    return acc;
  }, {});

  const pagination = buildPaginationMeta(totalCount, page, pageSize);
  const response = {
    ...paginatedResponse(cheques, pagination),
    summary: {
      totalAmount: aggregates._sum.amount || 0,
      averageAmount: aggregates._avg.amount || 0,
      statusCounts: statusSummary,
    },
  };

  if (isForCache) {
    return response;
  }

  return res.status(200).json(
    ApiResponse.success(
      response.data,
      'Cheques fetched successfully',
      { 
        pagination: response.pagination,
        summary: response.summary
      }
    )
  );
}

async function handlePost(req, res, session) {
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

  // Validation
  if (!chequeNo || !amount || !issueDate || !allocatedStudentId) {
    return res.status(400).json(
      ApiResponse.validationError({
        chequeNo: !chequeNo ? 'Cheque number is required' : undefined,
        amount: !amount ? 'Amount is required' : undefined,
        issueDate: !issueDate ? 'Issue date is required' : undefined,
        allocatedStudentId: !allocatedStudentId ? 'Student is required' : undefined,
      })
    );
  }

  // Validate amount
  const parsedAmount = parseFloat(amount);
  if (isNaN(parsedAmount) || parsedAmount <= 0) {
    return res.status(400).json(
      ApiResponse.validationError({ amount: 'Amount must be a positive number' })
    );
  }

  // Check if student exists
  const student = await prisma.student.findUnique({
    where: { id: allocatedStudentId },
    include: { department: true },
  });

  if (!student) {
    return res.status(400).json(
      ApiResponse.validationError({ allocatedStudentId: 'Student not found' })
    );
  }

  // Check if service provider exists (if provided)
  if (serviceProviderId) {
    const serviceProvider = await prisma.serviceProvider.findUnique({
      where: { id: serviceProviderId },
    });
    if (!serviceProvider) {
      return res.status(400).json(
        ApiResponse.validationError({ serviceProviderId: 'Service provider not found' })
      );
    }
  }

  // Create cheque and audit log in transaction
  const result = await prisma.$transaction(async (tx) => {
    const cheque = await tx.cheque.create({
      data: {
        chequeNo: chequeNo.trim(),
        amount: parsedAmount,
        issueDate: new Date(issueDate),
        status: status || 'NEW',
        allocatedStudentId,
        serviceProviderId: serviceProviderId || null,
        depositDate: depositDate ? new Date(depositDate) : null,
        rejectionReason: rejectionReason || null,
        additionalNotes: additionalNotes || null,
        imageUrl,
      },
      select: {
        id: true,
        chequeNo: true,
        amount: true,
        issueDate: true,
        status: true,
        allocatedStudent: {
          select: {
            id: true,
            name: true,
            department: {
              select: {
                name: true,
              },
            },
          },
        },
        serviceProvider: {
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
      ENTITY_TYPES.CHEQUE,
      cheque.id,
      {
        chequeNo: cheque.chequeNo,
        amount: cheque.amount,
        student: student.name,
        department: student.department.name,
      }
    );

    return cheque;
  });

  // Invalidate cache
  CacheInvalidation.cheque();

  res.status(201).json(
    ApiResponse.success(result, 'Cheque created successfully')
  );
}

// Export with cache and performance monitoring
export default asyncHandler(
  withPerformanceMonitoring(
    withCache(handler, (req) => CacheKeys.cheques(req.query), 60), // 1 minute cache
    'Cheques API'
  )
);