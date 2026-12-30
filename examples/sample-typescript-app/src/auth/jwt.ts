import jwt from "jsonwebtoken";
import { config } from "@shared/config";

export interface Claims {
  sub: string;
  role: "customer" | "admin";
}

export function signToken(claims: Claims): string {
  return jwt.sign(claims, config.jwtSecret, { expiresIn: "1h" });
}

export function verifyToken(token: string): Claims {
  return jwt.verify(token, config.jwtSecret) as Claims;
}
