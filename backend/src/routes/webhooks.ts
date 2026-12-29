import express from "express"
import { handleStripeWebhook } from "../controllers/webhookController"

const router = express.Router()

// Stripe webhook
router.post("/stripe", handleStripeWebhook)

export default router
