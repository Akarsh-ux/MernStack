const mongoose = require('mongoose');
const ApiError = require('./ApiError');

const isValidId = (id) => mongoose.isValidObjectId(id);

const validateId = (id, name = 'id') => {
  if (!isValidId(id)) throw new ApiError(400, `Invalid ${name} id`);
};

const requireFields = (body, fields) => {
  const missing = fields.filter(
    (f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === ''
  );
  if (missing.length) throw new ApiError(400, `Missing required fields: ${missing.join(', ')}`);
};

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value));

const toNumber = (value, name) => {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new ApiError(400, `${name} must be a valid number`);
  return n;
};

const toNonNegative = (value, name) => {
  const n = toNumber(value, name);
  if (n < 0) throw new ApiError(400, `${name} cannot be negative`);
  return n;
};

const toPositiveInt = (value, name) => {
  const n = toNumber(value, name);
  if (!Number.isInteger(n) || n <= 0) throw new ApiError(400, `${name} must be a whole number greater than zero`);
  return n;
};

const toNonNegativeInt = (value, name) => {
  const n = toNumber(value, name);
  if (!Number.isInteger(n) || n < 0) throw new ApiError(400, `${name} must be a whole number (0 or more)`);
  return n;
};

const parseDate = (value) => {
  if (!value) return new Date();
  const d = new Date(value);
  if (isNaN(d.getTime())) throw new ApiError(400, 'Invalid date');
  return d;
};

// Builds a Mongo date range; the "to" date includes the whole day
const buildDateRange = (from, to) => {
  const range = {};
  if (from) range.$gte = parseDate(from);
  if (to) {
    const end = parseDate(to);
    end.setUTCHours(23, 59, 59, 999);
    range.$lte = end;
  }
  return Object.keys(range).length ? range : null;
};

const parsePagination = (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
  return { page, limit, skip: (page - 1) * limit };
};

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = {
  isValidId,
  validateId,
  requireFields,
  isEmail,
  toNonNegative,
  toPositiveInt,
  toNonNegativeInt,
  parseDate,
  buildDateRange,
  parsePagination,
  escapeRegex,
};
