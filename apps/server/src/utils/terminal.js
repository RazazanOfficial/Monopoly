const shouldColorize = !process.env.NO_COLOR;

const paint = (code, value) => {
  const text = String(value);
  if (!shouldColorize) return text;
  return `\u001b[${code}m${text}\u001b[0m`;
};

export const color = {
  bold: (value) => paint('1', value),
  cyan: (value) => paint('36', value),
  green: (value) => paint('32', value),
  yellow: (value) => paint('33', value),
  magenta: (value) => paint('35', value),
};

export function printTable(title, rows) {
  if (title) console.log(color.bold(title));
  console.table(rows);
}
