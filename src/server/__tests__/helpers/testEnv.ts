process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-backend-remediation';

export interface MockJsonResponse {
  statusCode: number;
  body: unknown;
  status: (code: number) => MockJsonResponse;
  json: (payload: unknown) => MockJsonResponse;
}

export function createMockResponse(): MockJsonResponse {
  return {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    }
  };
}
