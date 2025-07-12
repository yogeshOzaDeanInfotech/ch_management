import { prisma } from "./prisma";

export async function createAuditLog(
    adminId,
    action,
    entityType,
    entityId,
    details = null
) {
    try {
        await prisma.auditLog.create({
            data: {
                adminId,
                action,
                entityType,
                entityId,
                details: details ? JSON.stringify(details) : null,
            },
        });
    } catch (error) {
        console.error("Failed to create audit log:", error);
    }
}

export const AUDIT_ACTIONS = {
    CREATE: "CREATE",
    UPDATE: "UPDATE",
    DELETE: "DELETE",
};

export const ENTITY_TYPES = {
    DEPARTMENT: "DEPARTMENT",
    EMPLOYEE: "EMPLOYEE",
    CHEQUE: "CHEQUE",
};
