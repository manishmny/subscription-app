import type { Response, NextFunction } from "express"
import Plan from "../models/Plan"
import Transaction from "../models/Transaction"
import { createError } from "../utils/error"
import stripe from "../utils/stripe"
import type { AuthenticatedRequest } from "../types"

interface CreateCheckoutSessionRequestBody {
  priceId: string
}

interface CreatePlanRequestBody {
  name: string
  description: string
  price: number
  currency: string
  interval: "day" | "week" | "month" | "year"
  features: string[]
}

interface UpdatePlanRequestBody {
  name?: string
  description?: string
  isActive?: boolean
  features?: string[]
}

// Get all available plans
export const getPlans = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const plans = await Plan.find({ isActive: true })

    res.status(200).json({
      success: true,
      count: plans.length,
      plans,
    })
  } catch (error) {
    next(error)
  }
}

// Get user's current subscription
export const getCurrentSubscription = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = req.user

    if (!user) {
      return next(createError(401, "User not authenticated"))
    }

    // If user has an active subscription, fetch the latest details from Stripe
    if (user.subscription.subscriptionId) {
      try {
        const subscription = await stripe.subscriptions.retrieve(user.subscription.subscriptionId)

        // Update subscription details in database if needed
        if (
          subscription.status !== user.subscription.status ||
          subscription.cancel_at_period_end !== user.subscription.cancelAtPeriodEnd ||
          new Date(subscription.current_period_end * 1000).getTime() !== user.subscription.currentPeriodEnd?.getTime()
        ) {
          user.subscription.status = subscription.status as "active" | "inactive" | "past_due" | "canceled" | "trialing"
          user.subscription.cancelAtPeriodEnd = subscription.cancel_at_period_end
          user.subscription.currentPeriodEnd = new Date(subscription.current_period_end * 1000)
          await user.save()
        }

        // Get plan details
        let plan = null
        if (user.subscription.planId) {
          plan = await Plan.findOne({ stripePriceId: user.subscription.planId })
        }

        return res.status(200).json({
          success: true,
          subscription: {
            id: subscription.id,
            status: subscription.status,
            currentPeriodEnd: new Date(subscription.current_period_end * 1000),
            cancelAtPeriodEnd: subscription.cancel_at_period_end,
            plan,
          },
        })
      } catch (error) {
        console.error("Error fetching subscription from Stripe:", error)
        // Continue with local data if Stripe fetch fails
      }
    }

    // Return local subscription data
    let plan = null
    if (user.subscription.planId) {
      plan = await Plan.findOne({ stripePriceId: user.subscription.planId })
    }

    res.status(200).json({
      success: true,
      subscription: {
        id: user.subscription.subscriptionId,
        status: user.subscription.status,
        currentPeriodEnd: user.subscription.currentPeriodEnd,
        cancelAtPeriodEnd: user.subscription.cancelAtPeriodEnd,
        plan,
      },
    })
  } catch (error) {
    next(error)
  }
}

// Create checkout session for subscription
export const createCheckoutSession = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { priceId } = req.body as CreateCheckoutSessionRequestBody
    const user = req.user

    if (!user) {
      return next(createError(401, "User not authenticated"))
    }

    if (!priceId) {
      return next(createError(400, "Price ID is required"))
    }

    // Verify price exists
    const plan = await Plan.findOne({ stripePriceId: priceId })
    if (!plan) {
      return next(createError(404, "Plan not found"))
    }

    // Create checkout session
    const session = await stripe.checkout.sessions.create({
      customer: user.stripeCustomerId as string,
      payment_method_types: ["card"],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: "subscription",
      success_url: `${process.env.FRONTEND_URL}/dashboard?success=true`,
      cancel_url: `${process.env.FRONTEND_URL}/pricing?canceled=true`,
      metadata: {
        userId: user._id.toString(),
        planId: plan._id.toString(),
      },
    })

    res.status(200).json({
      success: true,
      sessionId: session.id,
      url: session.url,
    })
  } catch (error) {
    next(error)
  }
}

// Create customer portal session
export const createCustomerPortalSession = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = req.user

    if (!user) {
      return next(createError(401, "User not authenticated"))
    }

    if (!user.stripeCustomerId) {
      return next(createError(400, "User does not have a Stripe customer ID"))
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: `${process.env.FRONTEND_URL}/dashboard`,
    })

    res.status(200).json({
      success: true,
      url: session.url,
    })
  } catch (error) {
    next(error)
  }
}

// Cancel subscription
export const cancelSubscription = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = req.user

    if (!user) {
      return next(createError(401, "User not authenticated"))
    }

    if (!user.subscription.subscriptionId) {
      return next(createError(400, "No active subscription found"))
    }

    // Cancel at period end
    const subscription = await stripe.subscriptions.update(user.subscription.subscriptionId, {
      cancel_at_period_end: true,
    })

    // Update user subscription
    user.subscription.cancelAtPeriodEnd = true
    await user.save()

    res.status(200).json({
      success: true,
      message: "Subscription will be canceled at the end of the billing period",
      subscription: {
        id: subscription.id,
        status: subscription.status,
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      },
    })
  } catch (error) {
    next(error)
  }
}

// Resume canceled subscription
export const resumeSubscription = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = req.user

    if (!user) {
      return next(createError(401, "User not authenticated"))
    }

    if (!user.subscription.subscriptionId) {
      return next(createError(400, "No subscription found"))
    }

    if (!user.subscription.cancelAtPeriodEnd) {
      return next(createError(400, "Subscription is not scheduled for cancellation"))
    }

    // Resume subscription
    const subscription = await stripe.subscriptions.update(user.subscription.subscriptionId, {
      cancel_at_period_end: false,
    })

    // Update user subscription
    user.subscription.cancelAtPeriodEnd = false
    await user.save()

    res.status(200).json({
      success: true,
      message: "Subscription resumed successfully",
      subscription: {
        id: subscription.id,
        status: subscription.status,
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      },
    })
  } catch (error) {
    next(error)
  }
}

// Get user's transaction history
export const getTransactionHistory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = req.user?._id

    if (!userId) {
      return next(createError(401, "User not authenticated"))
    }

    const transactions = await Transaction.find({ userId })
      .sort({ createdAt: -1 })
      .populate("planId", "name description")

    res.status(200).json({
      success: true,
      count: transactions.length,
      transactions,
    })
  } catch (error) {
    next(error)
  }
}

// Admin: Create a new plan
export const createPlan = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { name, description, price, currency, interval, features } = req.body as CreatePlanRequestBody

    // Create price in Stripe
    const stripePrice = await stripe.prices.create({
      unit_amount: Math.round(price * 100), // Convert to cents
      currency,
      recurring: { interval },
      product_data: {
        name,
        description,
        metadata: {
          features: JSON.stringify(features),
        },
      },
    })

    // Create plan in database
    const plan = new Plan({
      name,
      description,
      stripePriceId: stripePrice.id,
      price,
      currency,
      interval,
      features,
    })

    await plan.save()

    res.status(201).json({
      success: true,
      message: "Plan created successfully",
      plan,
    })
  } catch (error) {
    next(error)
  }
}

// Admin: Update a plan
export const updatePlan = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params
    const { name, description, isActive, features } = req.body as UpdatePlanRequestBody

    const plan = await Plan.findById(id)

    if (!plan) {
      return next(createError(404, "Plan not found"))
    }

    // Update plan in database
    plan.name = name || plan.name
    plan.description = description || plan.description
    plan.isActive = isActive !== undefined ? isActive : plan.isActive
    plan.features = features || plan.features

    await plan.save()

    // Update product in Stripe
    await stripe.products.update(
      plan.stripePriceId.split("_")[1], // Extract product ID from price ID
      {
        name,
        description,
        active: isActive,
        metadata: {
          features: JSON.stringify(features),
        },
      },
    )

    res.status(200).json({
      success: true,
      message: "Plan updated successfully",
      plan,
    })
  } catch (error) {
    next(error)
  }
}

// Admin: Delete a plan
export const deletePlan = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params

    const plan = await Plan.findById(id)

    if (!plan) {
      return next(createError(404, "Plan not found"))
    }

    // Deactivate plan instead of deleting
    plan.isActive = false
    await plan.save()

    // Deactivate product in Stripe
    await stripe.products.update(
      plan.stripePriceId.split("_")[1], // Extract product ID from price ID
      {
        active: false,
      },
    )

    res.status(200).json({
      success: true,
      message: "Plan deactivated successfully",
    })
  } catch (error) {
    next(error)
  }
}
    