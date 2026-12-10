/** Prefix spreadsheet formula triggers so exported text never executes as a formula. */
export function neutralizeCsvFormula(text: string): string {
  return /^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text) ? `'${text}` : text;
}
