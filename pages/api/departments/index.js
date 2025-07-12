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
                const departments = await prisma.department.findMany({
                    include: {
                        employees: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                    orderBy: {
                        name: "asc",
                    },
                });

                res.status(200).json(departments);
            } catch (error) {
                console.error("Error fetching departments:", error);
                res.status(500).json({ error: "Internal server error" });
            }
            break;

        case "POST":
            try {
                const { name } = req.body;

                if (!name) {
                    return res
                        .status(400)
                        .json({ error: "Department name is required" });
                }

                const department = await prisma.department.create({
                    data: {
                        name: name.trim(),
                    },
                });

                // Create audit log
                await createAuditLog(
                    session.user.id,
                    AUDIT_ACTIONS.CREATE,
                    ENTITY_TYPES.DEPARTMENT,
                    department.id,
                    { name: department.name }
                );

                res.status(201).json(department);
            } catch (error) {
                console.error("Error creating department:", error);
                if (error.code === "P2002") {
                    res.status(400).json({
                        error: "Department name already exists",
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
