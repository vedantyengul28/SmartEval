export function createSuccess(data = null, message = 'Success') {
  return { success: true, message, data };
}

export function createError(message = 'An error occurred', code = 'INTERNAL_ERROR', details = undefined) {
  const err = new Error(message);
  err.code = code;
  if (details !== undefined) err.details = details;
  return err;
}

export function initialsOf(name) {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function omit(obj, ...keys) {
  if (!obj) return obj;
  const copy = { ...obj };
  keys.forEach((k) => delete copy[k]);
  return copy;
}

export function camelToSnake(str) {
  return str.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
}

export function snakeToCamel(str) {
  return str.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

export function mapKeys(obj, mapper) {
  if (Array.isArray(obj)) return obj.map((o) => mapKeys(o, mapper));
  if (obj && typeof obj === 'object' && obj.constructor === Object) {
    return Object.fromEntries(Object.entries(obj).map(([k, v]) => [mapper(k), mapKeys(v, mapper)]));
  }
  return obj;
}

export const toCamel = (o) => mapKeys(o, snakeToCamel);
