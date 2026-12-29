import mongoose, { Schema, type Model } from "mongoose"
import type { PlanDocument } from "../types"

const planSchema = new Schema<PlanDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    stripePriceId: {
      type: String,
      required: true,
      unique: true,
    },
    price: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: "usd",
    },
    interval: {
      type: String,
      enum: ["day", "week", "month", "year"],
      default: "month",
    },
    features: [
      {
        type: String,
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
)

const Plan: Model<PlanDocument> = mongoose.model<PlanDocument>("Plan", planSchema)

export default Plan
