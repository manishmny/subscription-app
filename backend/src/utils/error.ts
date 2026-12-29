import type { AppError } from "../types"

export const createError = (statusCode: number, message: string): AppError => {
  const error: AppError = new Error(message)
  error.statusCode = statusCode
  return error
}
