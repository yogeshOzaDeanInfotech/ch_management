export function getPaginationParams(query) {
  const page = Math.max(parseInt(query.page || "1", 10) || 1, 1);
  const pageSizeRaw = parseInt(query.pageSize || "10", 10) || 10;
  const maxPageSize = parseInt(process.env.API_MAX_PAGE_SIZE || "100", 10);
  const pageSize = Math.min(Math.max(pageSizeRaw, 1), maxPageSize);
  const skip = (page - 1) * pageSize;
  const take = pageSize;
  return { page, pageSize, skip, take };
}

export function buildPaginationMeta(totalCount, page, pageSize) {
  const totalPages = Math.max(Math.ceil(totalCount / pageSize), 1);
  return {
    currentPage: page,
    totalPages,
    totalItems: totalCount,
    itemsPerPage: pageSize,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

/**
 * Ensures sort params are safe and within an allowlist.
 * Returns a tuple { sortBy, sortOrder }
 */
export function ensureSortParams(sortByRaw, sortOrderRaw, allowedFields, fallbackField) {
  const sortBy = allowedFields.includes(sortByRaw) ? sortByRaw : fallbackField;
  const sortOrder = (sortOrderRaw === 'asc' || sortOrderRaw === 'desc') ? sortOrderRaw : 'asc';
  return { sortBy, sortOrder };
}

