'use strict';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function parsePagination(query = {}, allowedSortFields = ['createdAt']) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || DEFAULT_PAGE);
  const rawLimit = Number.parseInt(query.limit, 10) || DEFAULT_LIMIT;
  const limit = Math.min(MAX_LIMIT, Math.max(1, rawLimit));
  const skip = (page - 1) * limit;

  let sort = { createdAt: -1 };
  if (typeof query.sortBy === 'string' && allowedSortFields.includes(query.sortBy)) {
    const order = String(query.sortOrder || 'desc').toLowerCase() === 'asc' ? 1 : -1;
    sort = { [query.sortBy]: order };
  }

  return { page, limit, skip, sort };
}

module.exports = { parsePagination, DEFAULT_LIMIT, MAX_LIMIT };
