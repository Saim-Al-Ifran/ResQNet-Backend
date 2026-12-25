"use strict";
// auth.validation.ts
Object.defineProperty(exports, "__esModule", { value: true });
exports.loginSchema = exports.registerSchema = void 0;
const zod_1 = require("zod");
exports.registerSchema = zod_1.z.object({
    name: zod_1.z
        .string()
        .trim()
        .min(2, "Name must be at least 2 characters"),
    email: zod_1.z
        .string()
        .trim()
        .email("Invalid email address")
        .transform((email) => email.toLowerCase()),
    password: zod_1.z
        .string()
        .min(8, "Password must be at least 8 characters")
        .max(72, "Password cannot exceed 72 characters"),
    phoneNumber: zod_1.z
        .string()
        .trim()
        .min(1, "Phone number is required"),
});
exports.loginSchema = zod_1.z.object({
    email: zod_1.z
        .string()
        .trim()
        .email("Invalid email address")
        .transform((email) => email.toLowerCase()),
    password: zod_1.z
        .string()
        .min(1, "Password is required"),
});
