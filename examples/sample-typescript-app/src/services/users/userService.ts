import { UserRepository } from "@db";
import { logger } from "@shared/logger";
import { z } from "zod";

const Email = z.string().email();

export class UserService {
  private repo = new UserRepository();

  async find(id: string) {
    return this.repo.findById(id);
  }

  async register(email: string, name: string) {
    Email.parse(email);
    logger.info("registering user");
    return this.repo.insert({ email, name });
  }
}
