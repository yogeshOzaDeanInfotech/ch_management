import { getServerSession } from "next-auth/next";
import { authOptions } from "../auth/[...nextauth]";
import { prisma } from "../../../lib/prisma";
import {
    createAuditLog,
    AUDIT_ACTIONS,
    ENTITY_TYPES,
} from "../../../lib/audit";

export default async function handler(req, res) {
    const session = await getServerSession(req, res, authOptions);

    if (!session) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    const { method } = req;

    switch (method) {
        case "GET":
            try {
                const { employeeId, status, departmentId } = req.query;

                let whereClause = {};

                if (employeeId) {
                    whereClause.allocatedEmployeeId = employeeId;
                }

                if (status) {
                    whereClause.status = status;
                }

                if (departmentId) {
                    whereClause.allocatedEmployee = {
                        departmentId: departmentId,
                    };
                }

                const cheques = await prisma.cheque.findMany({
                    where: whereClause,
                    include: {
                        allocatedEmployee: {
                            select: {
                                id: true,
                                name: true,
                                department: {
                                    select: {
                                        id: true,
                                        name: true,
                                    },
                                },
                            },
                        },
                    },
                    orderBy: {
                        issueDate: "desc",
                    },
                });

                res.status(200).json(cheques);
            } catch (error) {
                console.error("Error fetching cheques:", error);
                res.status(500).json({ error: "Internal server error" });
            }
            break;

        case "POST":
            try {
                const {
                    chequeNo,
                    amount,
                    payeeName,
                    bankName,
                    issueDate,
                    status,
                    allocatedEmployeeId,
                    imageUrl,
                } = req.body;

                if (
                    !chequeNo ||
                    !amount ||
                    !payeeName ||
                    !bankName ||
                    !issueDate ||
                    !allocatedEmployeeId
                ) {
                    return res.status(400).json({
                        error: "Cheque number, amount, payee name, bank name, issue date, and allocated employee are required",
                    });
                }

                // Check if employee exists
                const employee = await prisma.employee.findUnique({
                    where: { id: allocatedEmployeeId },
                    include: {
                        department: true,
                    },
                });

                if (!employee) {
                    return res
                        .status(400)
                        .json({ error: "Employee not found" });
                }

                const cheque = await prisma.cheque.create({
                    data: {
                        chequeNo: chequeNo.trim(),
                        amount: parseFloat(amount),
                        payeeName: payeeName.trim(),
                        bankName: bankName.trim(),
                        issueDate: new Date(issueDate),
                        status: status || "HOLD",
                        allocatedEmployeeId,
                        imageUrl,
                    },
                    include: {
                        allocatedEmployee: {
                            select: {
                                id: true,
                                name: true,
                                department: {
                                    select: {
                                        id: true,
                                        name: true,
                                    },
                                },
                            },
                        },
                    },
                });

                // Create audit log
                await createAuditLog(
                    session.user.id,
                    AUDIT_ACTIONS.CREATE,
                    ENTITY_TYPES.CHEQUE,
                    cheque.id,
                    {
                        chequeNo: cheque.chequeNo,
                        amount: cheque.amount,
                        employee: employee.name,
                        department: employee.department.name,
                    }
                );

                res.status(201).json(cheque);
            } catch (error) {
                console.error("Error creating cheque:", error);
                if (error.code === "P2002") {
                    res.status(400).json({
                        error: "Cheque number already exists",
                    });
                } else {
                    res.status(500).json({ error: "Internal server error" });
                }
            }
            break;

        default:
            res.setHeader("Allow", ["GET", "POST"]);
            res.status(405).end(`Method ${method} Not Allowed`);
    }
}
