/**
 * Standardized API response utilities
 */

export class ApiResponse {
  /**
   * Success response
   */
  static success(data, message = 'Success', meta = {}) {
    return {
      success: true,
      message,
      data,
      ...meta,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Error response
   */
  static error(message = 'An error occurred', code = 'ERROR', statusCode = 500) {
    return {
      success: false,
      error: {
        message,
        code,
      },
      timestamp: new Date().toISOString(),
      statusCode,
    };
  }

  /**
   * Validation error response
   */
  static validationError(errors) {
    return {
      success: false,
      error: {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        details: errors,
      },
      timestamp: new Date().toISOString(),
      statusCode: 400,
    };
  }

  /**
   * Not found response
   */
  static notFound(resource = 'Resource') {
    return {
      success: false,
      error: {
        message: `${resource} not found`,
        code: 'NOT_FOUND',
      },
      timestamp: new Date().toISOString(),
      statusCode: 404,
    };
  }

  /**
   * Unauthorized response
   */
  static unauthorized(message = 'Unauthorized') {
    return {
      success: false,
      error: {
        message,
        code: 'UNAUTHORIZED',
      },
      timestamp: new Date().toISOString(),
      statusCode: 401,
    };
  }

  /**
   * Forbidden response
   */
  static forbidden(message = 'Access forbidden') {
    return {
      success: false,
      error: {
        message,
        code: 'FORBIDDEN',
      },
      timestamp: new Date().toISOString(),
      statusCode: 403,
    };
  }
}

/**
 * Error handler middleware
 */
export function handleApiError(error, res) {
  console.error('API Error:', error);

  // Prisma errors
  if (error.code === 'P2002') {
    const field = error.meta?.target?.[0] || 'field';
    return res.status(400).json(
      ApiResponse.validationError({
        [field]: `This ${field} already exists`,
      })
    );
  }

  if (error.code === 'P2025') {
    return res.status(404).json(ApiResponse.notFound());
  }

  // Default error
  return res.status(500).json(
    ApiResponse.error('Internal server error', 'INTERNAL_ERROR', 500)
  );
}

/**
 * Async handler wrapper to catch errors
 */
export function asyncHandler(handler) {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      handleApiError(error, res);
    }
  };
}

/**
 * Performance monitoring wrapper
 */
export function withPerformanceMonitoring(handler, operationName) {
  return async (req, res) => {
    const start = Date.now();
    
    // Add custom header for response time
    res.on('finish', () => {
      const duration = Date.now() - start;
      console.log(`[${operationName}] ${req.method} ${req.url} - ${duration}ms`);
    });

    res.setHeader('X-Response-Time', `${Date.now() - start}ms`);
    
    return handler(req, res);
  };
}