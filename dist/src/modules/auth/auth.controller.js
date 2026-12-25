"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.refreshToken = exports.logout = exports.me = exports.register = exports.login = void 0;
const auth_service_1 = require("./auth.service");
const auth_service_2 = require("./auth.service");
const cookieOptions = {
    httpOnly: true,
    secure: false,
    sameSite: "none",
};
const login = async (req, res, next) => {
    try {
        const data = req.body;
        const result = await (0, auth_service_2.loginUser)(data);
        // Set access token cookie
        res.cookie("accessToken", result.accessToken, {
            ...cookieOptions,
            maxAge: result.accessTokenMaxAge,
        });
        // Set refresh token cookie
        res.cookie("refreshToken", result.refreshToken, {
            ...cookieOptions,
            maxAge: result.refreshTokenMaxAge,
        });
        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                user: result.user,
            },
        });
    }
    catch (error) {
        next(error);
    }
};
exports.login = login;
const register = async (req, res, next) => {
    try {
        const data = req.body;
        const user = await (0, auth_service_1.registerUser)(data);
        return res.status(201).json({
            success: true,
            message: "Registration successful",
            data: {
                user,
            },
        });
    }
    catch (error) {
        next(error);
    }
};
exports.register = register;
const me = async (req, res, next) => {
    try {
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }
        const user = await (0, auth_service_1.getCurrentUser)(userId);
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "User no longer exists",
            });
        }
        return res.status(200).json({
            success: true,
            message: "User retrieved successfully",
            data: {
                user,
            },
        });
    }
    catch (error) {
        next(error);
    }
};
exports.me = me;
const logout = async (req, res, _next) => {
    try {
        const refreshToken = req.cookies?.refreshToken;
        if (refreshToken) {
            await (0, auth_service_1.logoutService)(refreshToken);
        }
        res.clearCookie("accessToken", {
            httpOnly: true,
            secure: true,
            sameSite: "none",
        });
        res.clearCookie("refreshToken", {
            httpOnly: true,
            secure: true,
            sameSite: "none",
        });
        res.status(200).json({
            success: true,
            message: "Logged out successfully",
        });
    }
    catch (error) {
        console.error("Logout error:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};
exports.logout = logout;
const refreshToken = async (req, res) => {
    try {
        const token = req.cookies?.refreshToken;
        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Refresh token is required",
            });
        }
        const tokens = await (0, auth_service_1.refreshUserTokens)(token);
        res.cookie("accessToken", tokens.accessToken, {
            ...cookieOptions,
            maxAge: auth_service_1.ACCESS_TOKEN_MAX_AGE,
        });
        res.cookie("refreshToken", tokens.refreshToken, {
            ...cookieOptions,
            maxAge: auth_service_1.REFRESH_TOKEN_MAX_AGE,
        });
        return res.status(200).json({
            success: true,
            message: "Tokens refreshed successfully",
        });
    }
    catch (error) {
        if (error instanceof Error &&
            error.message === "INVALID_REFRESH_TOKEN") {
            res.clearCookie("refreshToken", cookieOptions);
            return res.status(401).json({
                success: false,
                message: "Invalid or expired refresh token",
            });
        }
        console.error("Refresh token error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};
exports.refreshToken = refreshToken;
