import { Router } from "express";
import * as orders from "../controllers/orderController";
import { getUser, createUser } from "../controllers/userController";

export const router = Router();

router.get("/users/:id", getUser);
router.post("/users", createUser);
router.post("/orders", orders.placeOrder);
router.get("/orders/:id/report", orders.orderReport);
