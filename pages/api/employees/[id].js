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
                const employee = await prisma.employee.findUnique({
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

                if (!employee) {
                    return res
                        .status(404)
                        .json({ error: "Employee not found" });
                }

                res.status(200).json(employee);
            } catch (error) {
                console.error("Error fetching employee:", error);
                res.status(500).json({ error: "Internal server error" });
            }
            break;

        case "PUT":
            try {
                const {
                    name,
                    mobile,
                    email,
                    doj,
                    skills,
                    aadhar,
                    pan,
                    dob,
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
                    return res
                        .status(400)
                        .json({ error: "Name and department are required" });
                }

                const existingEmployee = await prisma.employee.findUnique({
                    where: { id },
                    include: {
                        department: true,
                    },
                });

                if (!existingEmployee) {
                    return res
                        .status(404)
                        .json({ error: "Employee not found" });
                }

                // Check if department exists
                const department = await prisma.department.findUnique({
                    where: { id: departmentId },
                });

                if (!department) {
                    return res
                        .status(400)
                        .json({ error: "Department not found" });
                }

                const employee = await prisma.employee.update({
                    where: { id },
                    data: {
                        name: name.trim(),
                        mobile,
                        email,
                        doj: doj ? new Date(doj) : null,
                        skills,
                        aadhar,
                        pan,
                        dob: dob ? new Date(dob) : null,
                        qualification,
                        avatarUrl,
                        aadharFileUrl,
                        panFileUrl,
                        otherFiles,
                        post,
                        address,
                        contact,
                        guardianName,
                        postalCode,
                        references,
                        departmentId,
                    },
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
                    ENTITY_TYPES.EMPLOYEE,
                    employee.id,
                    {
                        name: employee.name,
                        oldDepartment: existingEmployee.department.name,
                        newDepartment: department.name,
                    }
                );

                res.status(200).json(employee);
            } catch (error) {
                console.error("Error updating employee:", error);
                if (error.code === "P2002") {
                    res.status(400).json({
                        error: "Employee with this email/aadhar/pan already exists",
                    });
                } else {
                    res.status(500).json({ error: "Internal server error" });
                }
            }
            break;

        case "DELETE":
            try {
                const existingEmployee = await prisma.employee.findUnique({
                    where: { id },
                    include: {
                        department: true,
                        cheques: true,
                    },
                });

                if (!existingEmployee) {
                    return res
                        .status(404)
                        .json({ error: "Employee not found" });
                }

                if (existingEmployee.cheques.length > 0) {
                    return res.status(400).json({
                        error: "Cannot delete employee with assigned cheques. Please reassign or remove cheques first.",
                    });
                }

                await prisma.employee.delete({
                    where: { id },
                });

                // Create audit log
                await createAuditLog(
                    session.user.id,
                    AUDIT_ACTIONS.DELETE,
                    ENTITY_TYPES.EMPLOYEE,
                    id,
                    {
                        name: existingEmployee.name,
                        department: existingEmployee.department.name,
                    }
                );

                res.status(200).json({
                    message: "Employee deleted successfully",
                });
            } catch (error) {
                console.error("Error deleting employee:", error);
                res.status(500).json({ error: "Internal server error" });
            }
            break;

        default:
            res.setHeader("Allow", ["GET", "PUT", "DELETE"]);
            res.status(405).end(`Method ${method} Not Allowed`);
    }
}
