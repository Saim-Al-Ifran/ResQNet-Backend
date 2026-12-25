"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.refreshUserTokens = exports.logoutService = exports.getCurrentUser = exports.registerUser = exports.loginUser = exports.REFRESH_TOKEN_MAX_AGE = exports.ACCESS_TOKEN_MAX_AGE = void 0;
const bcrypt_1 = __importDefault(require("bcrypt"));
const prisma_1 = require("../../lib/prisma");
const app_error_1 = require("../../utils/app-error");
const crypto_1 = require("crypto");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const ACCESS_TOKEN_EXPIRES_IN = "1h";
const REFRESH_TOKEN_EXPIRES_IN = "7d";
exports.ACCESS_TOKEN_MAX_AGE = 60 * 60 * 1000;
exports.REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const getJwtSecrets = () => {
    const accessSecret = process.env.JWT_ACCESS_SECRET;
    const refreshSecret = process.env.JWT_REFRESH_SECRET;
    if (!accessSecret || !refreshSecret) {
        throw new Error("JWT secrets are not configured");
    }
    return { accessSecret, refreshSecret };
};
const hashToken = (token) => {
    return (0, crypto_1.createHash)("sha256").update(token).digest("hex");
};
const loginUser = async (data) => {
    const { email, password } = data;
    // 1. Find user
    const user = await prisma_1.prisma.user.findUnique({
        where: { email },
    });
    if (!user) {
        throw new app_error_1.AppError(401, "Invalid email or password");
    }
    // 2. Compare password
    const isPasswordValid = await bcrypt_1.default.compare(password, user.passwordHash);
    if (!isPasswordValid) {
        throw new app_error_1.AppError(401, "Invalid email or password");
    }
    // 3. Generate JWT tokens
    const { accessSecret, refreshSecret } = getJwtSecrets();
    const accessToken = jsonwebtoken_1.default.sign({
        sub: user.id,
        role: user.role,
    }, accessSecret, {
        expiresIn: ACCESS_TOKEN_EXPIRES_IN,
    });
    const refreshToken = jsonwebtoken_1.default.sign({
        sub: user.id,
    }, refreshSecret, {
        expiresIn: REFRESH_TOKEN_EXPIRES_IN,
    });
    // 4. Hash refresh token
    const tokenHash = hashToken(refreshToken);
    // 5. Save refresh token in database
    await prisma_1.prisma.refreshToken.create({
        data: {
            tokenHash,
            userId: user.id,
            expiresAt: new Date(Date.now() + exports.REFRESH_TOKEN_MAX_AGE),
        },
    });
    // 6. Return necessary data
    return {
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            phoneNumber: user.phoneNumber,
            imgUrl: user.imgUrl,
            role: user.role,
        },
        accessToken,
        refreshToken,
        accessTokenMaxAge: exports.ACCESS_TOKEN_MAX_AGE,
        refreshTokenMaxAge: exports.REFRESH_TOKEN_MAX_AGE,
    };
};
exports.loginUser = loginUser;
const registerUser = async (data) => {
    const { name, email, password, phoneNumber } = data;
    // 1. Check whether email already exists
    const existingUser = await prisma_1.prisma.user.findUnique({
        where: { email },
    });
    if (existingUser) {
        throw new app_error_1.AppError(409, "Email is already registered");
    }
    // 2. Hash password
    const passwordHash = await bcrypt_1.default.hash(password, 12);
    // 3. Create user
    const user = await prisma_1.prisma.user.create({
        data: {
            name,
            email,
            passwordHash,
            phoneNumber,
        },
        select: {
            id: true,
            name: true,
            email: true,
            phoneNumber: true,
            imgUrl: true,
            role: true,
            createdAt: true,
        },
    });
    return user;
};
exports.registerUser = registerUser;
const getCurrentUser = async (userId) => {
    const user = await prisma_1.prisma.user.findUnique({
        where: {
            id: userId,
        },
        select: {
            id: true,
            name: true,
            email: true,
            phoneNumber: true,
            imgUrl: true,
            role: true,
            createdAt: true,
        },
    });
    return user;
};
exports.getCurrentUser = getCurrentUser;
const logoutService = async (refreshToken) => {
    await prisma_1.prisma.refreshToken.updateMany({
        where: {
            tokenHash: hashToken(refreshToken),
            revokedAt: null,
        },
        data: {
            revokedAt: new Date(),
        },
    });
};
exports.logoutService = logoutService;
const refreshUserTokens = async (token) => {
    const { accessSecret, refreshSecret } = getJwtSecrets();
    // 1. Verify refresh JWT
    let payload;
    try {
        const decoded = jsonwebtoken_1.default.verify(token, refreshSecret);
        if (typeof decoded === "string" ||
            !decoded.sub) {
            throw new Error("INVALID_REFRESH_TOKEN");
        }
        payload = decoded;
    }
    catch {
        throw new Error("INVALID_REFRESH_TOKEN");
    }
    // 2. Find stored refresh token
    const tokenHash = hashToken(token);
    const storedToken = await prisma_1.prisma.refreshToken.findUnique({
        where: { tokenHash },
        include: {
            user: {
                select: {
                    id: true,
                    role: true,
                },
            },
        },
    });
    if (!storedToken ||
        storedToken.revokedAt ||
        storedToken.expiresAt <= new Date() ||
        storedToken.userId !== payload.sub) {
        throw new Error("INVALID_REFRESH_TOKEN");
    }
    // 3. Generate new tokens
    const newAccessToken = jsonwebtoken_1.default.sign({
        sub: storedToken.user.id,
        role: storedToken.user.role,
    }, accessSecret, {
        expiresIn: ACCESS_TOKEN_EXPIRES_IN,
    });
    const newRefreshToken = jsonwebtoken_1.default.sign({
        sub: storedToken.user.id,
    }, refreshSecret, {
        expiresIn: REFRESH_TOKEN_EXPIRES_IN,
    });
    // 4. Prepare new refresh token record
    const newTokenHash = hashToken(newRefreshToken);
    const now = new Date();
    const newExpiresAt = new Date(now.getTime() + exports.REFRESH_TOKEN_MAX_AGE);
    // 5. Rotate refresh token atomically
    await prisma_1.prisma.$transaction(async (tx) => {
        const revoked = await tx.refreshToken.updateMany({
            where: {
                id: storedToken.id,
                revokedAt: null,
                expiresAt: { gt: now },
            },
            data: {
                revokedAt: now,
            },
        });
        if (revoked.count !== 1) {
            throw new Error("INVALID_REFRESH_TOKEN");
        }
        await tx.refreshToken.create({
            data: {
                tokenHash: newTokenHash,
                userId: storedToken.userId,
                expiresAt: newExpiresAt,
            },
        });
    });
    return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
    };
};
exports.refreshUserTokens = refreshUserTokens;
