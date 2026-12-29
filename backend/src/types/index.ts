import type { Request } from "express"
import type { Document, Types } from "mongoose"

export interface UserDocument extends Document {
  name: string
  email: string
  password: string
  role: "user" | "admin"
  stripeCustomerId: string | null
  subscription: {
    status: "active" | "inactive" | "past_due" | "canceled" | "trialing"
    planId: string | null
    subscriptionId: string | null
    currentPeriodEnd: Date | null
    cancelAtPeriodEnd: boolean
  }
  createdAt: Date
  updatedAt: Date
  comparePassword(candidatePassword: string): Promise<boolean>
}

export interface PlanDocument extends Document {
  name: string
  description: string
  stripePriceId: string
  price: number
  currency: string
  interval: "day" | "week" | "month" | "year"
  features: string[]
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface TransactionDocument extends Document {
  userId: Types.ObjectId
  stripeCustomerId: string
  stripeInvoiceId: string
  stripePaymentIntentId?: string
  amount: number
  currency: string
  status: "succeeded" | "pending" | "failed"
  planId?: Types.ObjectId
  subscriptionId?: string
  paymentMethod?: string
  metadata: Record<string, any>
  createdAt: Date
}

export interface AuthenticatedRequest extends Request {
  user?: UserDocument
}

export interface AppError extends Error {
  statusCode?: number
}
