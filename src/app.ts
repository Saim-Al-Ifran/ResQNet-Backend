import express from "express";
import cors from "cors";
import type { Request, Response } from "express";
import authRoutes from "./modules/auth/auth.routes";
import { errorHandler } from "./middlewares/error.middleware";
import cookieParser from "cookie-parser";
import path from 'path';
import YAML from 'yamljs';
import swaggerUI from 'swagger-ui-express';

// Load Swagger documentation
const swaggerDoc = YAML.load(path.join(__dirname, './docs/swagger.yaml'));

const app = express();
app.use(
  cors({
    origin: "*",
    credentials: true,
  })
);

app.use(express.json());
app.use(cookieParser());
app.use('/api-docs', swaggerUI.serve, swaggerUI.setup(swaggerDoc));
app.use("/auth", authRoutes);

app.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "ResQNet API is running"
  });
});
app.use(errorHandler);
export default app;