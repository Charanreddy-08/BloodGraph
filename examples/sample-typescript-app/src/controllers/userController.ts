import type { Request, Response } from "express";
import { UserService } from "../services/users/userService";
import { toHttpError } from "@shared/errors";

const users = new UserService();

export async function getUser(req: Request, res: Response) {
  try {
    res.json(await users.find(req.params.id));
  } catch (e) {
    res.status(500).json(toHttpError(e));
  }
}

export async function createUser(req: Request, res: Response) {
  res.json(await users.register(req.body.email, req.body.name));
}
