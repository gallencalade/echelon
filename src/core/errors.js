export class EchelonError extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.name = 'EchelonError';
    this.code = code;
  }
}

export function errorMessage(error) {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return 'Unknown error';
  }
}
