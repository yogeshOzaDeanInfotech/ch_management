/**
 * Global error handling utilities
 */
import React from 'react';

export class AppError extends Error {
  constructor(message, code = 'UNKNOWN_ERROR', statusCode = 500, details = null) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.timestamp = new Date().toISOString();
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      statusCode: this.statusCode,
      details: this.details,
      timestamp: this.timestamp,
    };
  }
}

/**
 * Common error types
 */
export const ErrorTypes = {
  // Client errors (4xx)
  VALIDATION_ERROR: (message, details) => 
    new AppError(message || 'Validation failed', 'VALIDATION_ERROR', 400, details),
  
  UNAUTHORIZED: (message) => 
    new AppError(message || 'Unauthorized', 'UNAUTHORIZED', 401),
  
  FORBIDDEN: (message) => 
    new AppError(message || 'Access forbidden', 'FORBIDDEN', 403),
  
  NOT_FOUND: (resource) => 
    new AppError(`${resource || 'Resource'} not found`, 'NOT_FOUND', 404),
  
  CONFLICT: (message) => 
    new AppError(message || 'Resource conflict', 'CONFLICT', 409),
  
  // Server errors (5xx)
  INTERNAL_ERROR: (message) => 
    new AppError(message || 'Internal server error', 'INTERNAL_ERROR', 500),
  
  DATABASE_ERROR: (message) => 
    new AppError(message || 'Database error', 'DATABASE_ERROR', 500),
  
  EXTERNAL_SERVICE_ERROR: (service, message) => 
    new AppError(
      message || `External service error: ${service}`, 
      'EXTERNAL_SERVICE_ERROR', 
      502
    ),
};

/**
 * Error handler for API routes
 */
export function handleApiError(error, req, res) {
  console.error(`[${req.method}] ${req.url} - Error:`, error);

  // Handle known AppError instances
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      success: false,
      error: error.toJSON(),
    });
  }

  // Handle Prisma errors
  if (error.code === 'P2002') {
    const field = error.meta?.target?.[0] || 'field';
    return res.status(400).json({
      success: false,
      error: {
        message: `The ${field} already exists`,
        code: 'DUPLICATE_ENTRY',
        statusCode: 400,
        details: { field },
      },
    });
  }

  if (error.code === 'P2025') {
    return res.status(404).json({
      success: false,
      error: {
        message: 'Record not found',
        code: 'NOT_FOUND',
        statusCode: 404,
      },
    });
  }

  if (error.code === 'P2003') {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Foreign key constraint violation',
        code: 'CONSTRAINT_VIOLATION',
        statusCode: 400,
      },
    });
  }

  // Handle validation errors
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        statusCode: 400,
        details: error.errors,
      },
    });
  }

  // Handle JWT errors
  if (error.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      error: {
        message: 'Invalid authentication token',
        code: 'INVALID_TOKEN',
        statusCode: 401,
      },
    });
  }

  if (error.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      error: {
        message: 'Authentication token expired',
        code: 'TOKEN_EXPIRED',
        statusCode: 401,
      },
    });
  }

  // Default error response
  return res.status(500).json({
    success: false,
    error: {
      message: process.env.NODE_ENV === 'production' 
        ? 'An unexpected error occurred' 
        : error.message,
      code: 'INTERNAL_ERROR',
      statusCode: 500,
    },
  });
}

/**
 * Error boundary for React components
 */
export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
    
    // Log to error reporting service
    if (typeof window !== 'undefined' && window.errorReporter) {
      window.errorReporter.log(error, errorInfo);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="max-w-md w-full space-y-8 p-8">
            <div className="text-center">
              <h1 className="text-4xl font-bold text-gray-900 mb-4">
                Oops! Something went wrong
              </h1>
              <p className="text-gray-600 mb-8">
                We&apos;re sorry for the inconvenience. Please try refreshing the page.
              </p>
              <button
                onClick={() => window.location.reload()}
                className="bg-blue-600 text-white px-6 py-3 rounded-md hover:bg-blue-700 transition-colors"
              >
                Refresh Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * Async error wrapper for API routes
 */
export function asyncApiHandler(handler) {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      handleApiError(error, req, res);
    }
  };
}

/**
 * Client-side error handler
 */
export function handleClientError(error, showToast = true) {
  console.error('Client error:', error);

  let message = 'An error occurred';
  
  if (error.response?.data?.error?.message) {
    message = error.response.data.error.message;
  } else if (error.message) {
    message = error.message;
  }

  if (showToast && typeof window !== 'undefined') {
    // Assuming toast is available globally
    if (window.toast) {
      window.toast.error(message);
    }
  }

  return message;
}