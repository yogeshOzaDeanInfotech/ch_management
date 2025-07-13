import { getServerSession } from "next-auth/next";
import { authOptions } from "../auth/[...nextauth]";
import { prisma } from "../../../lib/prisma";
import { generateEmployeeId } from "../../../lib/utils";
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
                const { departmentId } = req.query;

                const whereClause = departmentId ? { departmentId } : {};

                const employees = await prisma.employee.findMany({
                    where: whereClause,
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
                            },
                        },
                    },
                    orderBy: {
                        name: "asc",
                    },
                });

                res.status(200).json(employees);
            } catch (error) {
                console.error("Error fetching employees:", error);
                res.status(500).json({ error: "Internal server error" });
            }
            break;

        case "POST":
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

                // ✅ With MongoDB ObjectId, just use string directly
                const department = await prisma.department.findUnique({
                    where: { id: departmentId },
                });

                if (!department) {
                    return res
                        .status(400)
                        .json({ error: "Department not found" });
                }

                const employeeId = await generateEmployeeId();

                const employee = await prisma.employee.create({
                    data: {
                        employeeId,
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
                        departmentId, // ✅ use string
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

                // ✅ audit log
                await createAuditLog(
                    session.user.id,
                    AUDIT_ACTIONS.CREATE,
                    ENTITY_TYPES.EMPLOYEE,
                    employee.id,
                    {
                        name: employee.name,
                        department: department.name,
                    }
                );

                res.status(201).json(employee);
            } catch (error) {
                console.error(
                    "Error creating employee:",
                    error,
                    "code:",
                    error.code,
                    "meta:",
                    error.meta
                );
                if (error.code === "P2002") {
                    res.status(400).json({
                        error: "Employee with this email/aadhar/pan already exists",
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
