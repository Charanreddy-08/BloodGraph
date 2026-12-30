import { startServer } from "./gateway/server";

startServer(Number(process.env.PORT ?? 3000));
