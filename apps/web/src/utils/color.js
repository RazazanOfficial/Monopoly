export const isLightHex = (hex) => {
  const safe = (hex || '#111827').replace('#', '');
  const normalized = safe.length === 3 ? safe.split('').map((char) => char + char).join('') : safe;
  const bigint = parseInt(normalized, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.6;
};

export const getReadableTokenTextColor = (theme) => (isLightHex(theme?.bg) ? '#0f172a' : '#ffffff');

export const hexToRgba = (hex, alpha) => {
  const safe = (hex || '#111827').replace('#', '');
  const normalized = safe.length === 3 ? safe.split('').map((char) => char + char).join('') : safe;
  const bigint = parseInt(normalized, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};
