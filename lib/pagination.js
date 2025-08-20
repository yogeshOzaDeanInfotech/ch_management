/**
 * Pagination utilities for API responses
 */

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/**
 * Parse and validate pagination parameters from query
 * @param {Object} query - The request query object
 * @returns {Object} Pagination parameters
 */
export function getPaginationParams(query) {
  const page = Math.max(1, parseInt(query.page) || 1);
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, parseInt(query.pageSize) || DEFAULT_PAGE_SIZE)
  );
  const skip = (page - 1) * pageSize;

  return {
    page,
    pageSize,
    skip,
    take: pageSize,
  };
}

/**
 * Build pagination metadata for response
 * @param {number} totalCount - Total number of items
 * @param {number} page - Current page
 * @param {number} pageSize - Items per page
 * @returns {Object} Pagination metadata
 */
export function buildPaginationMeta(totalCount, page, pageSize) {
  const totalPages = Math.ceil(totalCount / pageSize);
  
  return {
    page,
    pageSize,
    totalCount,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

/**
 * Format paginated response
 * @param {Array} data - The data items
 * @param {Object} pagination - Pagination metadata
 * @returns {Object} Formatted response
 */
export function paginatedResponse(data, pagination) {
  return {
    data,
    pagination,
  };
}

/**
 * Apply cursor-based pagination for infinite scrolling
 * @param {Object} query - The request query object
 * @returns {Object} Cursor pagination parameters
 */
export function getCursorPaginationParams(query) {
  const limit = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, parseInt(query.limit) || DEFAULT_PAGE_SIZE)
  );
  
  const cursor = query.cursor ? { id: query.cursor } : undefined;
  
  return {
    take: limit + 1, // Take one extra to check if there's more
    ...(cursor && { 
      skip: 1, // Skip the cursor
      cursor 
    }),
  };
}

/**
 * Build cursor pagination response
 * @param {Array} items - The data items
 * @param {number} limit - The requested limit
 * @returns {Object} Cursor pagination response
 */
export function cursorPaginatedResponse(items, limit) {
  let hasMore = false;
  
  if (items.length > limit) {
    hasMore = true;
    items.pop(); // Remove the extra item
  }
  
  const nextCursor = hasMore && items.length > 0 
    ? items[items.length - 1].id 
    : null;
    
  return {
    data: items,
    pagination: {
      hasMore,
      nextCursor,
    },
  };
}

/**
 * Build sorting parameters
 * @param {Object} query - The request query object
 * @param {Object} defaultSort - Default sorting configuration
 * @returns {Object} Prisma orderBy clause
 */
export function getSortingParams(query, defaultSort = { createdAt: 'desc' }) {
  const { sortBy, sortOrder } = query;
  
  if (!sortBy) {
    return defaultSort;
  }
  
  const order = sortOrder === 'asc' ? 'asc' : 'desc';
  
  // Handle nested sorting (e.g., "department.name")
  if (sortBy.includes('.')) {
    const parts = sortBy.split('.');
    let orderBy = {};
    let current = orderBy;
    
    for (let i = 0; i < parts.length - 1; i++) {
      current[parts[i]] = {};
      current = current[parts[i]];
    }
    
    current[parts[parts.length - 1]] = order;
    return orderBy;
  }
  
  return { [sortBy]: order };
}