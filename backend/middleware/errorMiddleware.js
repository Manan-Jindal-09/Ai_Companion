const logger = require('../config/logger');

const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

const getAiErrorResponse = (err, originalUrl = '') => {
  const isAiRoute = /^\/api\/(chat|voice|memory|emotion|dashboard)/.test(originalUrl);
  if (!isAiRoute) return null;

  const isAiAuthError =
    err.name === 'AuthenticationError' ||
    /incorrect api key|api key|unauthorized|unauthenticated|permission denied/i.test(err.message || '');

  if (/grok fallback is configured/i.test(err.message || '')) {
    return {
      status: 502,
      error: err.message,
    };
  }

  if (isAiAuthError) {
    return {
      status: 502,
      error: 'AI provider configuration error. Add a valid API key to use AI features.',
    };
  }

  const isAiRateLimitError =
    err.status === 429 ||
    err.name === 'RateLimitError' ||
    /rate limit|resource has been exhausted|too many requests|quota exceeded/i.test(err.message || '');

  const isAiQuotaError =
    err.code === 'insufficient_quota' ||
    err.type === 'insufficient_quota' ||
    /insufficient_quota|current quota|billing details|free_tier_requests|generaterequestsperdayperprojectmodel-freetier/i.test(err.message || '');

  if (isAiQuotaError) {
    return {
      status: 503,
      error: 'AI provider quota exceeded. Increase quota or wait for the provider limit to reset.',
    };
  }

  if (isAiRateLimitError) {
    return {
      status: 503,
      error: 'AI provider rate limit reached. Please try again shortly.',
    };
  }

  const isAiModelError =
    err.code === 'model_not_found' ||
    /model .* does not exist|model_not_found|unsupported model|not found for api version/i.test(err.message || '');

  if (isAiModelError) {
    return {
      status: 502,
      error: 'AI provider model configuration is invalid. Update the configured model.',
    };
  }

  return null;
};

const errorHandler = (err, req, res, next) => {
  const aiError = getAiErrorResponse(err, req.originalUrl);
  if (aiError) {
    return res.status(aiError.status).json({ error: aiError.error });
  }

  const statusCode = err.statusCode || err.status || 500;

  // Log server errors
  if (statusCode >= 500) {
    logger.error('Server Error:', {
      message: err.message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
      url: req.originalUrl,
      method: req.method,
    });
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: 'Validation failed', details: messages });
  }

  if (err.message === 'CORS origin not allowed.') {
    return res.status(403).json({ error: err.message });
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(409).json({ error: `${field} already exists.` });
  }

  // Mongoose cast error
  if (err.name === 'CastError') {
    return res.status(400).json({ error: `Invalid ${err.path}: ${err.value}` });
  }

  res.status(statusCode).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = { notFound, errorHandler, getAiErrorResponse };
