"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticate = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const authenticate = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        let token = req.cookies.accessToken || (authHeader && authHeader.split(' ')[1]);
        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }
        const accessSecret = process.env.JWT_ACCESS_SECRET;
        if (!accessSecret) {
            throw new Error("JWT_ACCESS_SECRET is not configured");
        }
        const decoded = jsonwebtoken_1.default.verify(token, accessSecret);
        if (typeof decoded === "string" || !decoded.sub) {
            return res.status(401).json({
                success: false,
                message: "Invalid access token",
            });
        }
        req.userId = decoded.sub;
        next();
    }
    catch (error) {
        if (error instanceof jsonwebtoken_1.default.JsonWebTokenError) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired access token",
            });
        }
        next(error);
    }
};
exports.authenticate = authenticate;
