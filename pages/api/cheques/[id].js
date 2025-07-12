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
    const { id } = req.query;

    switch (method) {
        case "GET":
            try {
                const cheque = await prisma.cheque.findUnique({
                    where: { id },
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

                if (!cheque) {
                    return res.status(404).json({ error: "Cheque not found" });
                }

                res.status(200).json(cheque);
            } catch (error) {
                console.error("Error fetching cheque:", error);
                res.status(500).json({ error: "Internal server error" });
            }
            break;

        case "PUT":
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

                const existingCheque = await prisma.cheque.findUnique({
                    where: { id },
                    include: {
                        allocatedEmployee: {
                            include: {
                                department: true,
                            },
                        },
                    },
                });

                if (!existingCheque) {
                    return res.status(404).json({ error: "Cheque not found" });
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

                const cheque = await prisma.cheque.update({
                    where: { id },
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
                    AUDIT_ACTIONS.UPDATE,
                    ENTITY_TYPES.CHEQUE,
                    cheque.id,
                    {
                        chequeNo: cheque.chequeNo,
                        oldStatus: existingCheque.status,
                        newStatus: cheque.status,
                        oldEmployee: existingCheque.allocatedEmployee.name,
                        newEmployee: employee.name,
                    }
                );

                res.status(200).json(cheque);
            } catch (error) {
                console.error("Error updating cheque:", error);
                if (error.code === "P2002") {
                    res.status(400).json({
                        error: "Cheque number already exists",
                    });
                } else {
                    res.status(500).json({ error: "Internal server error" });
                }
            }
            break;

        case "DELETE":
            try {
                const existingCheque = await prisma.cheque.findUnique({
                    where: { id },
                    include: {
                        allocatedEmployee: {
                            include: {
                                department: true,
                            },
                        },
                    },
                });

                if (!existingCheque) {
                    return res.status(404).json({ error: "Cheque not found" });
                }

                await prisma.cheque.delete({
                    where: { id },
                });

                // Create audit log
                await createAuditLog(
                    session.user.id,
                    AUDIT_ACTIONS.DELETE,
                    ENTITY_TYPES.CHEQUE,
                    id,
                    {
                        chequeNo: existingCheque.chequeNo,
                        amount: existingCheque.amount,
                        employee: existingCheque.allocatedEmployee.name,
                        department:
                            existingCheque.allocatedEmployee.department.name,
                    }
                );

                res.status(200).json({
                    message: "Cheque deleted successfully",
                });
            } catch (error) {
                console.error("Error deleting cheque:", error);
                res.status(500).json({ error: "Internal server error" });
            }
            break;

        default:
            res.setHeader("Allow", ["GET", "PUT", "DELETE"]);
            res.status(405).end(`Method ${method} Not Allowed`);
    }
}
