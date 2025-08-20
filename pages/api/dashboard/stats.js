import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { CacheKeys, withCache } from '../../../lib/cache';
import { ApiResponse, asyncHandler, withPerformanceMonitoring } from '../../../lib/response';
import { getPaginationParams, buildPaginationMeta } from '../../../lib/pagination';

async function handler(req, res, isForCache = false) {
  const session = await getServerSession(req, res, authOptions);

  if (!session) {
    if (isForCache) throw new Error('Unauthorized');
    return res.status(401).json(ApiResponse.unauthorized());
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json(
      ApiResponse.error(`Method ${req.method} Not Allowed`, 'METHOD_NOT_ALLOWED', 405)
    );
  }

  return handleGetStats(req, res, isForCache);
}

async function handleGetStats(req, res, isForCache) {
  const {
    period = 'all',
    departmentId,
    studentId,
    status,
    serviceProviderId,
    minAmount,
    maxAmount,
    startDate,
    endDate,
    searchTerm,
  } = req.query;

  const { page, pageSize, skip, take } = getPaginationParams(req.query);

  // Build comprehensive where clause
  let whereClause = {};

  // Date range filters
  if (startDate && endDate) {
    whereClause.issueDate = {
      gte: new Date(startDate),
      lte: new Date(endDate),
    };
  } else if (period && period !== 'all') {
    const dateFilter = getDateFilterByPeriod(period);
    if (dateFilter) {
      whereClause = { ...whereClause, ...dateFilter };
    }
  }

  // Other filters
  if (departmentId && departmentId !== 'all') {
    whereClause.allocatedStudent = {
      departmentId: departmentId,
    };
  }

  if (studentId && studentId !== 'all') {
    whereClause.allocatedStudentId = studentId;
  }

  if (status && status !== 'all') {
    whereClause.status = status;
  }

  if (serviceProviderId && serviceProviderId !== 'all') {
    whereClause.serviceProviderId = serviceProviderId;
  }

  if (minAmount || maxAmount) {
    whereClause.amount = {};
    if (minAmount) whereClause.amount.gte = parseFloat(minAmount);
    if (maxAmount) whereClause.amount.lte = parseFloat(maxAmount);
  }

  if (searchTerm) {
    whereClause.OR = [{ chequeNo: { contains: searchTerm, mode: 'insensitive' } }];
  }

  // Execute optimized parallel queries
  const [
    chequeStats,
    totalAmount,
    departmentStats,
    recentCheques,
    totalChequesCount,
    serviceProviderStats,
    topStudents,
  ] = await Promise.all([
    // Get cheque statistics by status
    prisma.cheque.groupBy({
      by: ['status'],
      where: whereClause,
      _count: { id: true },
      _sum: { amount: true },
    }),

    // Get total amount
    prisma.cheque.aggregate({
      where: whereClause,
      _sum: { amount: true },
      _count: { id: true },
    }),

    // Get department statistics (optimized)
    prisma.$queryRaw`
      SELECT 
        d.id,
        d.name,
        COUNT(DISTINCT c.id) as "totalCheques",
        COALESCE(SUM(c.amount), 0) as "totalAmount",
        COUNT(CASE WHEN c.status = 'NEW' THEN 1 END) as "newCount",
        COUNT(CASE WHEN c.status = 'PASS' THEN 1 END) as "passCount",
        COUNT(CASE WHEN c.status = 'CANCELLED' THEN 1 END) as "cancelledCount",
        COUNT(CASE WHEN c.status = 'REVERT' THEN 1 END) as "revertCount",
        COUNT(CASE WHEN c.status = 'HOLD' THEN 1 END) as "holdCount"
      FROM departments d
      LEFT JOIN students s ON s."departmentId" = d.id
      LEFT JOIN cheques c ON c."allocatedStudentId" = s.id
        ${whereClause.issueDate ? prisma.Prisma.sql`AND c."issueDate" BETWEEN ${whereClause.issueDate.gte} AND ${whereClause.issueDate.lte}` : prisma.Prisma.empty}
        ${status ? prisma.Prisma.sql`AND c.status = ${status}` : prisma.Prisma.empty}
      GROUP BY d.id, d.name
      ORDER BY "totalAmount" DESC
    `,

    // Get recent cheques with pagination
    prisma.cheque.findMany({
      where: whereClause,
      select: {
        id: true,
        chequeNo: true,
        amount: true,
        issueDate: true,
        status: true,
        allocatedStudent: {
          select: {
            name: true,
            department: {
              select: { name: true },
            },
          },
        },
        serviceProvider: {
          select: { name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    }),

    // Total count for pagination
    prisma.cheque.count({ where: whereClause }),

    // Service provider statistics (optimized)
    prisma.$queryRaw`
      SELECT 
        sp.id,
        sp.name,
        sp.description,
        COUNT(c.id) as "totalCheques",
        COALESCE(SUM(c.amount), 0) as "totalAmount",
        COALESCE(SUM(CASE WHEN c.status = 'PASS' THEN c.amount ELSE 0 END), 0) as "amountPaid",
        COUNT(CASE WHEN c.status = 'PASS' THEN 1 END) as "completedChequeCount"
      FROM service_providers sp
      LEFT JOIN cheques c ON c."serviceProviderId" = sp.id
        ${whereClause.issueDate ? prisma.Prisma.sql`AND c."issueDate" BETWEEN ${whereClause.issueDate.gte} AND ${whereClause.issueDate.lte}` : prisma.Prisma.empty}
      GROUP BY sp.id, sp.name, sp.description
      HAVING COUNT(c.id) > 0
      ORDER BY "totalAmount" DESC
      LIMIT 10
    `,

    // Top students by cheque amount
    prisma.$queryRaw`
      SELECT 
        s.id,
        s.name,
        d.name as "departmentName",
        COUNT(c.id) as "totalCheques",
        COALESCE(SUM(c.amount), 0) as "totalAmount"
      FROM students s
      INNER JOIN departments d ON s."departmentId" = d.id
      LEFT JOIN cheques c ON c."allocatedStudentId" = s.id
        ${whereClause.issueDate ? prisma.Prisma.sql`AND c."issueDate" BETWEEN ${whereClause.issueDate.gte} AND ${whereClause.issueDate.lte}` : prisma.Prisma.empty}
      GROUP BY s.id, s.name, d.name
      HAVING COUNT(c.id) > 0
      ORDER BY "totalAmount" DESC
      LIMIT 10
    `,
  ]);

  // Get trend data for the last 30 days (optimized)
  const trendStartDate = new Date();
  trendStartDate.setDate(trendStartDate.getDate() - 30);
  
  const trendData = await prisma.$queryRaw`
    SELECT 
      DATE(c."issueDate") as date,
      COUNT(c.id) as count,
      COALESCE(SUM(c.amount), 0) as amount
    FROM cheques c
    WHERE c."issueDate" >= ${trendStartDate}
      ${whereClause.allocatedStudentId ? prisma.Prisma.sql`AND c."allocatedStudentId" = ${whereClause.allocatedStudentId}` : prisma.Prisma.empty}
      ${whereClause.status ? prisma.Prisma.sql`AND c.status = ${whereClause.status}` : prisma.Prisma.empty}
    GROUP BY DATE(c."issueDate")
    ORDER BY date ASC
  `;

  const pagination = buildPaginationMeta(totalChequesCount, page, pageSize);

  const response = {
    summary: {
      totalCheques: totalAmount._count.id,
      totalAmount: totalAmount._sum.amount || 0,
      period,
      averageAmount: totalAmount._count.id > 0 
        ? (totalAmount._sum.amount || 0) / totalAmount._count.id 
        : 0,
    },
    chequesByStatus: chequeStats.map(stat => ({
      status: stat.status,
      count: stat._count.id,
      amount: stat._sum.amount || 0,
      percentage: totalAmount._count.id > 0 
        ? (stat._count.id / totalAmount._count.id * 100).toFixed(2)
        : 0,
    })),
    departmentStats: departmentStats.map(dept => ({
      id: dept.id,
      name: dept.name,
      totalCheques: Number(dept.totalCheques),
      totalAmount: Number(dept.totalAmount),
      statusCounts: {
        NEW: Number(dept.newCount),
        PASS: Number(dept.passCount),
        CANCELLED: Number(dept.cancelledCount),
        REVERT: Number(dept.revertCount),
        HOLD: Number(dept.holdCount),
      },
    })),
    topStudents: topStudents.map(student => ({
      id: student.id,
      name: student.name,
      department: student.departmentName,
      totalCheques: Number(student.totalCheques),
      totalAmount: Number(student.totalAmount),
    })),
    serviceProviderStats: serviceProviderStats.map(provider => ({
      id: provider.id,
      name: provider.name,
      description: provider.description,
      totalCheques: Number(provider.totalCheques),
      totalAmount: Number(provider.totalAmount),
      amountPaid: Number(provider.amountPaid),
      completedChequeCount: Number(provider.completedChequeCount),
    })),
    trendData: trendData.map(item => ({
      date: item.date.toISOString().split('T')[0],
      count: Number(item.count),
      amount: Number(item.amount),
    })),
    recentCheques,
    pagination,
  };

  if (isForCache) {
    return response;
  }

  return res.status(200).json(
    ApiResponse.success(response, 'Dashboard stats fetched successfully')
  );
}

function getDateFilterByPeriod(period) {
  const now = new Date();
  let dateFilter = {};

  switch (period) {
    case 'today':
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      dateFilter = { issueDate: { gte: today } };
      break;
    case 'weekly':
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      dateFilter = { issueDate: { gte: weekAgo } };
      break;
    case 'monthly':
      const monthAgo = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
      dateFilter = { issueDate: { gte: monthAgo } };
      break;
    case 'quarterly':
      const quarterAgo = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());
      dateFilter = { issueDate: { gte: quarterAgo } };
      break;
    case 'yearly':
      const yearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
      dateFilter = { issueDate: { gte: yearAgo } };
      break;
  }

  return dateFilter;
}

// Export with cache and performance monitoring
export default asyncHandler(
  withPerformanceMonitoring(
    withCache(handler, (req) => CacheKeys.dashboardStats(req.query), 120), // 2 minutes cache
    'Dashboard Stats API'
  )
);