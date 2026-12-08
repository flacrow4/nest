
export interface JwtPayload {
  sub: number;
  email: string;
  iat: number;
  exp: number;
  jti: string;
}

export interface AuthenticatedRequest {
  headers: {
    authorization?: string;
  };
  user: {
    id: number;
    email: string;
  };
}
