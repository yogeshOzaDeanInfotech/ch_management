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
                const department = await prisma.department.findUnique({
                    where: { id },
                    include: {
                        employees: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                });

                if (!department) {
                    return res
                        .status(404)
                        .json({ error: "Department not found" });
                }

                res.status(200).json(department);
            } catch (error) {
                console.error("Error fetching department:", error);
                res.status(500).json({ error: "Internal server error" });
            }
            break;

        case "PUT":
            try {
                const { name } = req.body;

                if (!name) {
                    return res
                        .status(400)
                        .json({ error: "Department name is required" });
                }

                const existingDepartment = await prisma.department.findUnique({
                    where: { id },
                });

                if (!existingDepartment) {
                    return res
                        .status(404)
                        .json({ error: "Department not found" });
                }

                const department = await prisma.department.update({
                    where: { id },
                    data: {
                        name: name.trim(),
                    },
                });

                // Create audit log
                await createAuditLog(
                    session.user.id,
                    AUDIT_ACTIONS.UPDATE,
                    ENTITY_TYPES.DEPARTMENT,
                    department.id,
                    {
                        oldName: existingDepartment.name,
                        newName: department.name,
                    }
                );

                res.status(200).json(department);
            } catch (error) {
                console.error("Error updating department:", error);
                if (error.code === "P2002") {
                    res.status(400).json({
                        error: "Department name already exists",
                    });
                } else {
                    res.status(500).json({ error: "Internal server error" });
                }
            }
            break;

        case "DELETE":
            try {
                const existingDepartment = await prisma.department.findUnique({
                    where: { id },
                    include: {
                        employees: true,
                    },
                });

                if (!existingDepartment) {
                    return res
                        .status(404)
                        .json({ error: "Department not found" });
                }

                if (existingDepartment.employees.length > 0) {
                    return res.status(400).json({
                        error: "Cannot delete department with employees. Please reassign or remove employees first.",
                    });
                }

                await prisma.department.delete({
                    where: { id },
                });

                // Create audit log
                await createAuditLog(
                    session.user.id,
                    AUDIT_ACTIONS.DELETE,
                    ENTITY_TYPES.DEPARTMENT,
                    id,
                    { name: existingDepartment.name }
                );

                res.status(200).json({
                    message: "Department deleted successfully",
                });
            } catch (error) {
                console.error("Error deleting department:", error);
                res.status(500).json({ error: "Internal server error" });
            }
            break;

        default:
            res.setHeader("Allow", ["GET", "PUT", "DELETE"]);
            res.status(405).end(`Method ${method} Not Allowed`);
    }
}
