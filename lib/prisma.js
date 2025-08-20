import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis;

// Initialize Prisma with query optimization
export const prisma = globalForPrisma.prisma || new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

// Query optimization helpers
export const prismaOptimized = {
  /**
   * Find many with optimized includes
   */
  findManyOptimized: async (model, options = {}) => {
    const { select, include, ...rest } = options;
    
    // Use select over include when possible for better performance
    if (include && !select) {
      const optimizedSelect = {};
      for (const [key, value] of Object.entries(include)) {
        if (value === true) {
          optimizedSelect[key] = { select: { id: true, name: true } };
        } else if (typeof value === 'object' && value.select) {
          optimizedSelect[key] = value;
        }
      }
      
      return prisma[model].findMany({
        ...rest,
        select: {
          ...optimizedSelect,
          id: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    }
    
    return prisma[model].findMany(options);
  },

  /**
   * Batch queries for better performance
   */
  batchQueries: async (queries) => {
    return Promise.all(queries);
  },

  /**
   * Transaction with timeout
   */
  transaction: async (fn, options = {}) => {
    return prisma.$transaction(fn, {
      maxWait: options.maxWait || 5000,
      timeout: options.timeout || 10000,
      isolationLevel: options.isolationLevel,
    });
  },
};
