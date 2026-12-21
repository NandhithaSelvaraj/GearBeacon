'use strict';

const { ZodError } = require('zod');
const ApiError = require('../utils/ApiError');

/**
 * Validates req.body, req.params, and/or req.query using Zod schemas.
 */
function validate({ body, params, query } = {}) {
  return (req, _res, next) => {
    try {
      if (params) {
        req.params = params.parse(req.params);
      }
      if (query) {
        req.query = query.parse(req.query);
      }
      if (body) {
        req.body = body.parse(req.body);
      }
      return next();
    } catch (err) {
      if (err instanceof ZodError) {
        const formatted = err.errors.map((issue) => ({
          field: issue.path.join('.') || 'root',
          message: issue.message,
          code: issue.code,
        }));
        return next(ApiError.badRequest('Request validation failed', formatted, 'VALIDATION_ERROR'));
      }
      return next(err);
    }
  };
}

module.exports = validate;
