import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { useState, useCallback, useMemo, useEffect } from 'react';

/**
 * Custom hook for paginated data fetching with search and filters
 */
export function usePaginatedQuery({
  queryKey,
  queryFn,
  pageSize = 20,
  filters = {},
  enabled = true,
  staleTime = 60000, // 1 minute
  cacheTime = 300000, // 5 minutes
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [localFilters, setLocalFilters] = useState(filters);

  // Debounced search
  const debouncedSearch = useDebounce(search, 300);

  // Build query params
  const queryParams = useMemo(() => ({
    page,
    pageSize,
    search: debouncedSearch,
    ...localFilters,
  }), [page, pageSize, debouncedSearch, localFilters]);

  // Query
  const query = useQuery({
    queryKey: [...queryKey, queryParams],
    queryFn: () => queryFn(queryParams),
    keepPreviousData: true,
    enabled,
    staleTime,
    cacheTime,
  });

  // Pagination helpers
  const goToPage = useCallback((newPage) => {
    setPage(newPage);
  }, []);

  const nextPage = useCallback(() => {
    if (query.data?.pagination?.hasNextPage) {
      setPage(p => p + 1);
    }
  }, [query.data]);

  const previousPage = useCallback(() => {
    if (query.data?.pagination?.hasPreviousPage) {
      setPage(p => p - 1);
    }
  }, [query.data]);

  const updateFilters = useCallback((newFilters) => {
    setLocalFilters(prev => ({ ...prev, ...newFilters }));
    setPage(1); // Reset to first page on filter change
  }, []);

  const clearFilters = useCallback(() => {
    setLocalFilters({});
    setSearch('');
    setPage(1);
  }, []);

  return {
    // Data
    data: query.data?.data || [],
    pagination: query.data?.pagination || {
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    },
    
    // Query state
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    
    // Pagination controls
    page,
    goToPage,
    nextPage,
    previousPage,
    
    // Filter controls
    search,
    setSearch,
    filters: localFilters,
    updateFilters,
    clearFilters,
    
    // Query controls
    refetch: query.refetch,
  };
}

/**
 * Custom hook for infinite scrolling
 */
export function useInfiniteScrollQuery({
  queryKey,
  queryFn,
  pageSize = 20,
  filters = {},
  enabled = true,
  staleTime = 60000,
  cacheTime = 300000,
}) {
  const [search, setSearch] = useState('');
  const [localFilters, setLocalFilters] = useState(filters);
  
  const debouncedSearch = useDebounce(search, 300);

  const queryParams = useMemo(() => ({
    limit: pageSize,
    search: debouncedSearch,
    ...localFilters,
  }), [pageSize, debouncedSearch, localFilters]);

  const query = useInfiniteQuery({
    queryKey: [...queryKey, queryParams],
    queryFn: ({ pageParam }) => queryFn({ ...queryParams, cursor: pageParam }),
    getNextPageParam: (lastPage) => lastPage.pagination?.nextCursor,
    enabled,
    staleTime,
    cacheTime,
  });

  // Flatten pages data
  const data = useMemo(() => 
    query.data?.pages?.flatMap(page => page.data) || [],
    [query.data]
  );

  const updateFilters = useCallback((newFilters) => {
    setLocalFilters(prev => ({ ...prev, ...newFilters }));
  }, []);

  const clearFilters = useCallback(() => {
    setLocalFilters({});
    setSearch('');
  }, []);

  return {
    // Data
    data,
    
    // Query state
    isLoading: query.isLoading,
    isFetchingNextPage: query.isFetchingNextPage,
    hasNextPage: query.hasNextPage,
    isError: query.isError,
    error: query.error,
    
    // Infinite scroll controls
    fetchNextPage: query.fetchNextPage,
    
    // Filter controls
    search,
    setSearch,
    filters: localFilters,
    updateFilters,
    clearFilters,
    
    // Query controls
    refetch: query.refetch,
  };
}

/**
 * Debounce hook
 */
function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

/**
 * Custom hook for optimistic updates
 */
export function useOptimisticUpdate(queryClient, queryKey) {
  const optimisticUpdate = useCallback(async (updater) => {
    // Cancel any outgoing refetches
    await queryClient.cancelQueries(queryKey);

    // Snapshot the previous value
    const previousData = queryClient.getQueryData(queryKey);

    // Optimistically update
    queryClient.setQueryData(queryKey, updater);

    // Return a context object with a rollback function
    return { previousData };
  }, [queryClient, queryKey]);

  const rollback = useCallback((context) => {
    queryClient.setQueryData(queryKey, context.previousData);
  }, [queryClient, queryKey]);

  return { optimisticUpdate, rollback };
}