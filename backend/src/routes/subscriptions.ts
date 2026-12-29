import express from "express"
import {
  getPlans,
  getCurrentSubscription,
  createCheckoutSession,
  createCustomerPortalSession,
  cancelSubscription,
  resumeSubscription,
  getTransactionHistory,
  createPlan,
  updatePlan,
  deletePlan,
} from "../controllers/subscriptionController"
import { verifyToken, verifyAdmin } from "../middleware/auth"

const router = express.Router()

// Public routes
router.get("/plans", getPlans)

// User routes
router.get("/current", verifyToken, getCurrentSubscription)
router.post("/checkout", verifyToken, createCheckoutSession)
router.post("/portal", verifyToken, createCustomerPortalSession)
router.post("/cancel", verifyToken, cancelSubscription)
router.post("/resume", verifyToken, resumeSubscription)
router.get("/transactions", verifyToken, getTransactionHistory)

// Admin routes
router.post("/plans", verifyToken, verifyAdmin, createPlan)
router.put("/plans/:id", verifyToken, verifyAdmin, updatePlan)
router.delete("/plans/:id", verifyToken, verifyAdmin, deletePlan)

export default router
