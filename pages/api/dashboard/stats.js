import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';

export default async function handler(req, res) {
  const session = await getServerSession(req, res, authOptions);

  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { method } = req;

  if (method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${method} Not Allowed`);
  }

  try {
    const {
      period = 'all',
      departmentId,
      employeeId,
      status,
      serviceProviderId,
      bankName,
      minAmount,
      maxAmount,
      startDate,
      endDate,
      searchTerm,
      page = '1',
      pageSize = '10',
    } = req.query;

    // Build comprehensive where clause
    let whereClause = {};

    // Date range filters
    if (startDate && endDate) {
      whereClause.issueDate = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      };
    } else if (period && period !== 'all') {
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
      whereClause = { ...whereClause, ...dateFilter };
    }

    // Department filter
    if (departmentId && departmentId !== 'all') {
      whereClause.allocatedEmployee = {
        ...whereClause.allocatedEmployee,
        departmentId: departmentId,
      };
    }

    // Employee filter
    if (employeeId && employeeId !== 'all') {
      whereClause.allocatedEmployeeId = employeeId;
    }

    // Status filter
    if (status && status !== 'all') {
      whereClause.status = status;
    }

    // Service Provider filter
    if (serviceProviderId && serviceProviderId !== 'all') {
      whereClause.serviceProviderId = serviceProviderId;
    }

    // Amount range filters
    if (minAmount || maxAmount) {
      whereClause.amount = {};
      if (minAmount) whereClause.amount.gte = parseFloat(minAmount);
      if (maxAmount) whereClause.amount.lte = parseFloat(maxAmount);
    }

    // Search term filter
    if (searchTerm) {
      whereClause.OR = [{ chequeNo: { contains: searchTerm, mode: 'insensitive' } }];
    }

    // Get cheque statistics by status
    const chequeStats = await prisma.cheque.groupBy({
      by: ['status'],
      where: whereClause,
      _count: {
        id: true,
      },
      _sum: {
        amount: true,
      },
    });

    // Get total counts
    const totalCheques = await prisma.cheque.count({
      where: whereClause,
    });

    const totalAmount = await prisma.cheque.aggregate({
      where: whereClause,
      _sum: {
        amount: true,
      },
    });

    // Get department-wise statistics
    const departmentStats = await prisma.department.findMany({
      select: {
        id: true,
        name: true,
        employees: {
          select: {
            cheques: {
              where: whereClause,
              select: {
                id: true,
                amount: true,
                status: true,
              },
            },
          },
        },
      },
    });

    // Process department statistics
    const departmentData = departmentStats.map(dept => {
      const allCheques = dept.employees.flatMap(emp => emp.cheques);
      const totalCheques = allCheques.length;
      const totalAmount = allCheques.reduce((sum, cheque) => sum + cheque.amount, 0);

      const statusCounts = allCheques.reduce((acc, cheque) => {
        acc[cheque.status] = (acc[cheque.status] || 0) + 1;
        return acc;
      }, {});

      return {
        id: dept.id,
        name: dept.name,
        totalCheques,
        totalAmount,
        statusCounts,
      };
    });

    // Get trend data for line chart (last 30 days)
    const trendData = await prisma.cheque.groupBy({
      by: ['issueDate'],
      where: {
        ...whereClause,
        issueDate: {
          gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        },
      },
      _count: {
        id: true,
      },
      _sum: {
        amount: true,
      },
      orderBy: {
        issueDate: 'asc',
      },
    });

    // Get total count for pagination
    const totalChequesCount = await prisma.cheque.count({
      where: whereClause,
    });

    // Calculate pagination
    const currentPage = parseInt(page);
    const itemsPerPage = parseInt(pageSize);
    const skip = (currentPage - 1) * itemsPerPage;

    // Recent cheques with enhanced data and pagination
    const recentCheques = await prisma.cheque.findMany({
      where: whereClause,
      include: {
        allocatedEmployee: {
          select: {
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
            name: true,
            description: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      skip,
      take: itemsPerPage,
    });

    // Get employee performance data
    const employeeStats = await prisma.employee.findMany({
      where: {
        cheques: {
          some: whereClause,
        },
      },
      select: {
        id: true,
        name: true,
        department: {
          select: {
            name: true,
          },
        },
        cheques: {
          where: whereClause,
          select: {
            id: true,
            amount: true,
            status: true,
          },
        },
      },
    });

    // Get service provider statistics
    const serviceProviderStats = await prisma.serviceProvider.findMany({
      select: {
        id: true,
        name: true,
        description: true,
        cheques: {
          where: whereClause,
          select: {
            id: true,
            amount: true,
            status: true,
          },
        },
      },
    });

    const serviceProviderData = serviceProviderStats.map(provider => {
      const allCheques = provider.cheques;
      const totalCheques = allCheques.length;
      const totalAmount = allCheques.reduce((sum, cheque) => sum + cheque.amount, 0);

      // Calculate amount paid (only from PASS cheques)
      const completedCheques = allCheques.filter(cheque => cheque.status === 'PASS');
      const amountPaid = completedCheques.reduce((sum, cheque) => sum + cheque.amount, 0);
      const completedChequeCount = completedCheques.length;

      const statusCounts = allCheques.reduce((acc, cheque) => {
        acc[cheque.status] = (acc[cheque.status] || 0) + 1;
        return acc;
      }, {});

      return {
        id: provider.id,
        name: provider.name,
        description: provider.description,
        totalCheques,
        totalAmount,
        amountPaid,
        completedChequeCount,
        statusCounts,
      };
    });

    const employeeData = employeeStats.map(emp => {
      const totalCheques = emp.cheques.length;
      const totalAmount = emp.cheques.reduce((sum, cheque) => sum + cheque.amount, 0);
      const statusCounts = emp.cheques.reduce((acc, cheque) => {
        acc[cheque.status] = (acc[cheque.status] || 0) + 1;
        return acc;
      }, {});

      return {
        id: emp.id,
        name: emp.name,
        department: emp.department.name,
        totalCheques,
        totalAmount,
        statusCounts,
      };
    });

    const response = {
      summary: {
        totalCheques,
        totalAmount: totalAmount._sum.amount || 0,
        period,
        filteredBy: Object.keys(req.query).filter(
          key => req.query[key] && req.query[key] !== 'all'
        ),
      },
      chequesByStatus: chequeStats.map(stat => ({
        status: stat.status,
        count: stat._count.id,
        amount: stat._sum.amount || 0,
      })),
      departmentStats: departmentData,
      employeeStats: employeeData,
      serviceProviderStats: serviceProviderData,
      trendData: trendData.map(item => ({
        date: item.issueDate.toISOString().split('T')[0],
        count: item._count.id,
        amount: item._sum.amount || 0,
      })),
      recentCheques,
      pagination: {
        currentPage,
        totalPages: Math.ceil(totalChequesCount / itemsPerPage),
        totalItems: totalChequesCount,
        itemsPerPage,
        hasNextPage: currentPage < Math.ceil(totalChequesCount / itemsPerPage),
        hasPreviousPage: currentPage > 1,
      },
      filters: {
        period,
        departmentId,
        employeeId,
        status,
        bankName,
        minAmount,
        maxAmount,
        startDate,
        endDate,
        searchTerm,
      },
    };

    res.status(200).json(response);
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}
