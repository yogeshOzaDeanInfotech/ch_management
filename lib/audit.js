import { prisma } from './prisma';

export async function createAuditLog(adminId, action, entityType, entityId, details = null) {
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
    console.error('Failed to create audit log:', error);
  }
}

export async function createAuthAuditLog(adminId, action, details = null) {
  try {
    await prisma.auditLog.create({
      data: {
        adminId,
        action,
        entityType: 'AUTH',
        entityId: adminId, // For auth events, entityId is the user's own ID
        details: details ? JSON.stringify(details) : null,
      },
    });
  } catch (error) {
    console.error('Failed to create auth audit log:', error);
  }
}

export const AUDIT_ACTIONS = {
  CREATE: 'CREATE',
  UPDATE: 'UPDATE',
  DELETE: 'DELETE',
  LOGIN: 'LOGIN',
  LOGOUT: 'LOGOUT',
};

export const ENTITY_TYPES = {
  DEPARTMENT: 'DEPARTMENT',
  STUDENT: 'STUDENT',
  CHEQUE: 'CHEQUE',
  SERVICE_PROVIDER: 'SERVICE_PROVIDER',
  EXPENSE: 'EXPENSE',
  EMPLOYEE_REPOSITORY: 'EMPLOYEE_REPOSITORY',
  AUTH: 'AUTH',
};
