export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export class VerifierError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VerifierError';
  }
}

export class VerifierRejected extends VerifierError {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string) {
    super(`verifier rejected the presentation with HTTP ${status}`);
    this.name = 'VerifierRejected';
    this.status = status;
    this.body = body;
  }
}

export class VerifierUnavailable extends VerifierError {
  constructor(message: string) {
    super(message);
    this.name = 'VerifierUnavailable';
  }
}

export class VerifierMalformed extends VerifierError {
  constructor(message: string) {
    super(message);
    this.name = 'VerifierMalformed';
  }
}

export class RecorderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RecorderError';
  }
}
