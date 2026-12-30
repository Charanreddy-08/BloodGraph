import type { Request, Response, NextFunction } from "express";
import { verifyToken } from "./jwt";
import { AppError } from "@shared/errors";

export function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? "";
  if (!header.startsWith("Bearer ")) {
    return next(new AppError("unauthorized", 401));
  }
  (req as any).claims = verifyToken(header.slice(7));
  next();
}
