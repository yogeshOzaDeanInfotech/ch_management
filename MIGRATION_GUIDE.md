# Migration Guide: Performance Optimizations

This guide helps you migrate your existing code to use the new performance optimizations.

## 🚀 Quick Start

### 1. Install Dependencies (if any new ones)
```bash
npm install
```

### 2. Create Database Indexes
```bash
npm run db:indexes
```

### 3. Update Environment Variables
No new environment variables required.

## 📝 Step-by-Step Migration

### 1. Update API Endpoints

#### Before:
```javascript
// pages/api/students/index.js
const students = await prisma.student.findMany({
  include: {
    department: true,
    cheques: true,
  },
});
res.status(200).json(students);
```

#### After:
```javascript
// pages/api/students/index.js
import { getPaginationParams, paginatedResponse } from '../../../lib/pagination';
import { ApiResponse, asyncHandler } from '../../../lib/response';

const handler = async (req, res) => {
  const { page, pageSize, skip, take } = getPaginationParams(req.query);
  
  const [students, totalCount] = await Promise.all([
    prisma.student.findMany({
      select: {
        // Only select needed fields
        id: true,
        name: true,
        email: true,
        department: { select: { id: true, name: true } },
      },
      skip,
      take,
    }),
    prisma.student.count(),
  ]);
  
  const response = paginatedResponse(students, { 
    page, pageSize, totalCount 
  });
  
  res.json(ApiResponse.success(response.data, 'Success', { 
    pagination: response.pagination 
  }));
};

export default asyncHandler(handler);
```

### 2. Update Frontend Components

#### Before:
```javascript
// pages/students.js
const { data: students = [], isLoading } = useQuery({
  queryKey: ['students'],
  queryFn: fetchStudents,
});

// Render all students
students.map(student => <StudentRow key={student.id} {...student} />)
```

#### After:
```javascript
// pages/students.js
import { usePaginatedQuery } from '../hooks/usePaginatedQuery';
import { OptimizedDataTable } from '../components/common/OptimizedDataTable';

const {
  data: students,
  pagination,
  isLoading,
  page,
  goToPage,
  search,
  setSearch,
} = usePaginatedQuery({
  queryKey: ['students'],
  queryFn: fetchStudents,
});

// Use optimized table with pagination
<OptimizedDataTable
  data={students}
  columns={columns}
  pagination={pagination}
  onPageChange={goToPage}
  isLoading={isLoading}
/>
```

### 3. Add Caching to APIs

#### Before:
```javascript
export default async function handler(req, res) {
  // Direct handler
}
```

#### After:
```javascript
import { withCache, CacheKeys } from '../../../lib/cache';

async function handler(req, res, isForCache) {
  // Handler logic
  if (isForCache) return data; // Return data for caching
  res.json(data);
}

export default withCache(
  handler,
  (req) => CacheKeys.students(req.query),
  60 // TTL in seconds
);
```

### 4. Update Dashboard Queries

#### Before:
```javascript
// Multiple separate queries
const totalStudents = await prisma.student.count();
const totalCheques = await prisma.cheque.count();
const departmentStats = await prisma.department.findMany({
  include: { students: { include: { cheques: true } } }
});
```

#### After:
```javascript
// Optimized parallel queries with raw SQL
const [stats, departmentStats] = await Promise.all([
  prisma.$queryRaw`
    SELECT 
      COUNT(DISTINCT s.id) as totalStudents,
      COUNT(DISTINCT c.id) as totalCheques,
      SUM(c.amount) as totalAmount
    FROM students s
    LEFT JOIN cheques c ON c."allocatedStudentId" = s.id
  `,
  prisma.$queryRaw`
    SELECT 
      d.id, d.name,
      COUNT(DISTINCT s.id) as studentCount,
      COUNT(c.id) as chequeCount,
      COALESCE(SUM(c.amount), 0) as totalAmount
    FROM departments d
    LEFT JOIN students s ON s."departmentId" = d.id
    LEFT JOIN cheques c ON c."allocatedStudentId" = s.id
    GROUP BY d.id, d.name
  `
]);
```

## 🔄 Gradual Migration Strategy

### Phase 1: Backend (Week 1)
1. ✅ Add pagination to all list APIs
2. ✅ Implement caching layer
3. ✅ Create database indexes
4. ✅ Standardize error handling

### Phase 2: Frontend (Week 2)
1. ✅ Update data fetching hooks
2. ✅ Implement optimized components
3. ✅ Add lazy loading
4. ✅ Update React Query configuration

### Phase 3: Testing & Monitoring (Week 3)
1. Load test APIs with large datasets
2. Monitor cache hit rates
3. Check component render performance
4. Validate error handling

## ⚠️ Breaking Changes

### 1. API Response Format
All APIs now return paginated responses:
```javascript
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "totalCount": 100,
    "totalPages": 5,
    "hasNextPage": true,
    "hasPreviousPage": false
  }
}
```

### 2. Frontend Data Access
Update data access from `response` to `response.data`:
```javascript
// Before
const students = response;

// After
const students = response.data;
const pagination = response.pagination;
```

## 🧪 Testing Checklist

- [ ] All APIs return paginated data
- [ ] Caching works correctly
- [ ] Error responses are standardized
- [ ] Frontend handles pagination
- [ ] Virtual scrolling works for large lists
- [ ] No console errors
- [ ] Performance metrics improved

## 🆘 Troubleshooting

### Issue: "Cannot find module '/lib/pagination'"
**Solution**: Ensure all utility files are created in the `/lib` directory.

### Issue: "Indexes not improving performance"
**Solution**: Run `npm run db:check-indexes` to verify indexes are created.

### Issue: "Cache not working"
**Solution**: Check cache keys are consistent between set and get operations.

### Issue: "Pagination breaking existing code"
**Solution**: Update frontend to handle new response format with pagination metadata.

## 📊 Measuring Success

### Performance Metrics to Track:
1. **API Response Time**: Should decrease by 50-70%
2. **Database Query Time**: Should decrease by 60-80%
3. **Frontend Load Time**: Should decrease by 40-50%
4. **Memory Usage**: Should remain stable with large datasets

### Tools for Monitoring:
- Chrome DevTools Performance tab
- React DevTools Profiler
- MongoDB Compass for query performance
- Network tab for API response times

## 🎯 Post-Migration Tasks

1. **Remove Old Code**: Delete unused components and utilities
2. **Update Documentation**: Document new patterns and utilities
3. **Team Training**: Share new patterns with team
4. **Monitor Performance**: Set up alerts for performance regression
5. **Gather Feedback**: Collect user feedback on performance improvements