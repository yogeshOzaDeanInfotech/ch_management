import { getServerSession } from "next-auth/next";
import { authOptions } from "../auth/[...nextauth]";
import { prisma } from "../../../lib/prisma";

export default async function handler(req, res) {
    const session = await getServerSession(req, res, authOptions);

    if (!session) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    const { method } = req;

    if (method !== "GET") {
        res.setHeader("Allow", ["GET"]);
        return res.status(405).end(`Method ${method} Not Allowed`);
    }

    try {
        const { period = "all", departmentId } = req.query;

        // Calculate date range based on period
        let dateFilter = {};
        const now = new Date();

        switch (period) {
            case "weekly":
                const weekAgo = new Date(
                    now.getTime() - 7 * 24 * 60 * 60 * 1000
                );
                dateFilter = { issueDate: { gte: weekAgo } };
                break;
            case "monthly":
                const monthAgo = new Date(
                    now.getFullYear(),
                    now.getMonth() - 1,
                    now.getDate()
                );
                dateFilter = { issueDate: { gte: monthAgo } };
                break;
            case "yearly":
                const yearAgo = new Date(
                    now.getFullYear() - 1,
                    now.getMonth(),
                    now.getDate()
                );
                dateFilter = { issueDate: { gte: yearAgo } };
                break;
            default:
                dateFilter = {};
        }

        // Add department filter if specified
        let whereClause = { ...dateFilter };
        if (departmentId) {
            whereClause.allocatedEmployee = {
                departmentId: departmentId,
            };
        }

        // Get cheque statistics by status
        const chequeStats = await prisma.cheque.groupBy({
            by: ["status"],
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
                            where: dateFilter,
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
        const departmentData = departmentStats.map((dept) => {
            const allCheques = dept.employees.flatMap((emp) => emp.cheques);
            const totalCheques = allCheques.length;
            const totalAmount = allCheques.reduce(
                (sum, cheque) => sum + cheque.amount,
                0
            );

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

        // Recent cheques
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
            },
            orderBy: {
                createdAt: "desc",
            },
            take: 10,
        });

        const response = {
            summary: {
                totalCheques,
                totalAmount: totalAmount._sum.amount || 0,
                period,
            },
            chequesByStatus: chequeStats.map((stat) => ({
                status: stat.status,
                count: stat._count.id,
                amount: stat._sum.amount || 0,
            })),
            departmentStats: departmentData,
            recentCheques,
        };

        res.status(200).json(response);
    } catch (error) {
        console.error("Error fetching dashboard stats:", error);
        res.status(500).json({ error: "Internal server error" });
    }
}
