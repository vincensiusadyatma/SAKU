export const PAGE_SIZE = 10;

/** Reads ?page or ?hal from the URL. Anything that is not a positive integer becomes page 1. */
export function pageParam(value: string | undefined) {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

/** Clamps the requested page to the valid range and returns the SQL offset or array slice start. */
export function pageInfo(total: number, requested: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(requested, pages);
  return { page, pages, size, offset: (page - 1) * size };
}
