function normalizeApiBase(value) {
  if (!value) return 'http://localhost:4000';
  return /^https?:\\/\\//i.test(value) ? value : `https://${value}`;
}
export const API_BASE = normalizeApiBase(import.meta.env.VITE_API_URL);
