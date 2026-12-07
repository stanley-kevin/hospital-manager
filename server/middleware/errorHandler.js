const errorHandler = (err, req, res, next) => {
    let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
    let message = err.message || 'Internal Server Error';

    // PostgreSQL unique constraint violation
    if (err.code === '23505') {
        statusCode = 400;
        message = 'Duplicate record already exists';
    }

    // PostgreSQL foreign key / check constraint / invalid text representation
    if (err.code === '23503' || err.code === '23514' || err.code === '22P02' || err.code === '23502') {
        statusCode = 400;
        message = err.detail || err.message || 'Invalid database input';
    }

    // JWT errors
    if (err.name === 'JsonWebTokenError') {
        statusCode = 401;
        message = 'Invalid token';
    }

    if (err.name === 'TokenExpiredError') {
        statusCode = 401;
        message = 'Token expired';
    }

    res.status(statusCode).json({
        success: false,
        message,
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
};

module.exports = errorHandler;
