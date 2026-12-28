'use strict';

function sendSuccess(res, { statusCode = 200, message = 'Success', data = null, meta = undefined } = {}) {
  const payload = {
    success: true,
    message,
    data,
  };
  if (meta !== undefined) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
}

function sendPaginated(
  res,
  { message = 'Success', items = [], total = 0, page = 1, limit = 20, extraMeta = {} } = {}
) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return res.status(200).json({
    success: true,
    message,
    data: items,
    meta: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
      ...extraMeta,
    },
  });
}

module.exports = {
  sendSuccess,
  sendPaginated,
};
