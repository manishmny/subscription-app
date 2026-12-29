import type { Request, Response, NextFunction } from "express"
import type { AppError } from "../types"

export const errorHandler = (err: AppError, req: Request, res: Response, next: NextFunction): void => {
  const statusCode = err.statusCode || 500
  const message = err.message || "Internal Server Error"

  console.error(`Error: ${statusCode} - ${message}`)
  if (err.stack) {
    console.error(err.stack)
  }

  res.status(statusCode).json({
    success: false,
    status: statusCode,
    message,
    stack: process.env.NODE_ENV === "development" ? err.stack : {},
  })
}
