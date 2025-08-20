import { getServerSession } from "next-auth/next";
import { authOptions } from "../auth/[...nextauth]";
import { prisma } from "../../../lib/prisma";
import {
    createAuditLog,
    AUDIT_ACTIONS,
    ENTITY_TYPES,
} from "../../../lib/audit";
import { getPaginationParams, buildPaginationMeta } from "../../../lib/api-helpers";
import { cache, cacheKeyFromRequest } from "../../../lib/cache";

export default async function handler(req, res) {
    const session = await getServerSession(req, res, authOptions);

    if (!session) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    const { method } = req;

    switch (method) {
        case "GET":
            try {
                const { search, sortBy = "name", sortOrder = "asc" } = req.query;
                const { page, pageSize, skip, take } = getPaginationParams(req.query);

                const whereClause = {};
                if (search) {
                    whereClause.OR = [
                        { name: { contains: search, mode: "insensitive" } },
                    ];
                }

                const cacheKey = cacheKeyFromRequest(req, `departments:${page}:${pageSize}:${sortBy}:${sortOrder}`);
                const result = await cache.wrap(cacheKey, 15000, async () => {
                    const [totalCount, departments] = await prisma.$transaction([
                        prisma.department.count({ where: whereClause }),
                        prisma.department.findMany({
                            where: whereClause,
                            select: {
                                id: true,
                                name: true,
                                createdAt: true,
                                updatedAt: true,
                                students: { select: { id: true, name: true } },
                            },
                            orderBy: { [sortBy]: sortOrder },
                            skip,
                            take,
                        }),
                    ]);

                    return { departments, pagination: buildPaginationMeta(totalCount, page, pageSize) };
                });

                res.status(200).json(result);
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
