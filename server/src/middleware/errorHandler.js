export const errorHandler = (err, req, res, next) => {
  console.error('[Error]', err);

  // Mongoose duplicate key error (11000)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_ENTRY',
        message: `A record with this ${field} already exists.`,
        field
      }
    });
  }

  // Mongoose optimistic concurrency error (VersionError)
  if (err.name === 'VersionError') {
    return res.status(409).json({
      success: false,
      error: {
        code: 'CONCURRENCY_CONFLICT',
        message: 'The resource was updated concurrently by another request. Please refresh and try again.'
      }
    });
  }

  // Mongoose CastError (e.g. invalid ObjectId)
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_ID',
        message: `Invalid format for resource identifier '${err.path}'`
      }
    });
  }

  // Custom application operational errors
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    error: {
      code: err.code || 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected server error occurred'
    }
  });
};
