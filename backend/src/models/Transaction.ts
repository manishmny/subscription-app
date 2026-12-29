import mongoose, { Schema, type Model } from "mongoose"
import type { TransactionDocument } from "../types"

const transactionSchema = new Schema<TransactionDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    stripeCustomerId: {
      type: String,
      required: true,
    },
    stripeInvoiceId: {
      type: String,
      required: true,
    },
    stripePaymentIntentId: {
      type: String,
    },
    amount: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: "usd",
    },
    status: {
      type: String,
      enum: ["succeeded", "pending", "failed"],
      required: true,
    },
    planId: {
      type: Schema.Types.ObjectId,
      ref: "Plan",
    },
    subscriptionId: {
      type: String,
    },
    paymentMethod: {
      type: String,
    },
    metadata: {
      type: Object,
      default: {},
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
)

const Transaction: Model<TransactionDocument> = mongoose.model<TransactionDocument>("Transaction", transactionSchema)

export default Transaction
