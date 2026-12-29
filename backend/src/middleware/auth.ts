import type { Response, NextFunction } from "express"
import jwt from "jsonwebtoken"
import User from "../models/User"
import { createError } from "../utils/error"
import type { AuthenticatedRequest } from "../types"

interface JwtPayload {
  userId: string
  email: string
  role: string
}

export const verifyToken = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next(createError(401, "Access denied. No token provided"))
    }

    const token = authHeader.split(" ")[1]

    if (!token) {
      return next(createError(401, "Access denied. No token provided"))
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as JwtPayload

    const user = await User.findById(decoded.userId).select("-password")

    if (!user) {
      return next(createError(404, "User not found"))
    }

    req.user = user
    next()
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return next(createError(401, "Invalid token"))
    }
    if (error instanceof jwt.TokenExpiredError) {
      return next(createError(401, "Token expired"))
    }
    next(error)
  }
}

export const verifyAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  verifyToken(req, res, () => {
    if (req.user?.role === "admin") {
      next()
    } else {
      return next(createError(403, "You are not authorized to perform this action"))
    }
  })
}

export const verifySubscription = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  verifyToken(req, res, () => {
    if (req.user?.subscription.status === "active" || req.user?.subscription.status === "trialing") {
      next()
    } else {
      return next(createError(403, "This action requires an active subscription"))
    }
  })
}
