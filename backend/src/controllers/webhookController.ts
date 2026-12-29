import type { Request, Response } from "express"
import User from "../models/User"
import Plan from "../models/Plan"
import Transaction from "../models/Transaction"
import stripe from "../utils/stripe"
import type Stripe from "stripe"

// Handle Stripe webhook events
export const handleStripeWebhook = async (req: Request, res: Response): Promise<void> => {
  const sig = req.headers["stripe-signature"] as string
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET as string

  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret)
  } catch (err) {
    const error = err as Error
    console.error(`Webhook Error: ${error.message}`)
    res.status(400).send(`Webhook Error: ${error.message}`)
    return
  }

  // Handle the event
  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session
        await handleCheckoutSessionCompleted(session)
        break
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice
        await handleInvoicePaid(invoice)
        break
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice
        await handleInvoicePaymentFailed(invoice)
        break
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription
        await handleSubscriptionUpdated(subscription)
        break
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription
        await handleSubscriptionDeleted(subscription)
        break
      }

      default:
        console.log(`Unhandled event type ${event.type}`)
    }

    res.status(200).json({ received: true })
  } catch (error) {
    console.error(`Error processing webhook: ${(error as Error).message}`)
    res.status(500).json({ error: "Failed to process webhook" })
  }
}

// Handle checkout.session.completed event
const handleCheckoutSessionCompleted = async (session: Stripe.Checkout.Session): Promise<void> => {
  if (session.mode !== "subscription") return

  const userId = session.metadata?.userId
  if (!userId) return

  // Get subscription details
  const subscription = await stripe.subscriptions.retrieve(session.subscription as string)

  // Update user subscription
  await User.findByIdAndUpdate(userId, {
    "subscription.status": subscription.status,
    "subscription.planId": subscription.items.data[0].price.id,
    "subscription.subscriptionId": subscription.id,
    "subscription.currentPeriodEnd": new Date(subscription.current_period_end * 1000),
    "subscription.cancelAtPeriodEnd": subscription.cancel_at_period_end,
  })
}

// Handle invoice.paid event
const handleInvoicePaid = async (invoice: Stripe.Invoice): Promise<void> => {
  if (!invoice.subscription) return

  // Find user by Stripe customer ID
  const user = await User.findOne({ stripeCustomerId: invoice.customer })
  if (!user) return

  // Update subscription status
  await User.findByIdAndUpdate(user._id, {
    "subscription.status": "active",
  })

  // Record transaction
  const transaction = new Transaction({
    userId: user._id,
    stripeCustomerId: invoice.customer,
    stripeInvoiceId: invoice.id,
    stripePaymentIntentId: invoice.payment_intent,
    amount: invoice.amount_paid / 100, // Convert from cents
    currency: invoice.currency,
    status: "succeeded",
    subscriptionId: invoice.subscription,
    paymentMethod: invoice.payment_method_types?.[0] || "card",
  })

  // Try to find plan
  if (invoice.lines?.data?.[0]?.price?.id) {
    const plan = await Plan.findOne({ stripePriceId: invoice.lines.data[0].price.id })
    if (plan) {
      transaction.planId = plan._id
    }
  }

  await transaction.save()
}

// Handle invoice.payment_failed event
const handleInvoicePaymentFailed = async (invoice: Stripe.Invoice): Promise<void> => {
  if (!invoice.subscription) return

  // Find user by Stripe customer ID
  const user = await User.findOne({ stripeCustomerId: invoice.customer })
  if (!user) return

  // Update subscription status
  await User.findByIdAndUpdate(user._id, {
    "subscription.status": "past_due",
  })

  // Record failed transaction
  const transaction = new Transaction({
    userId: user._id,
    stripeCustomerId: invoice.customer,
    stripeInvoiceId: invoice.id,
    stripePaymentIntentId: invoice.payment_intent,
    amount: invoice.amount_due / 100, // Convert from cents
    currency: invoice.currency,
    status: "failed",
    subscriptionId: invoice.subscription,
    paymentMethod: invoice.payment_method_types?.[0] || "card",
  })

  // Try to find plan
  if (invoice.lines?.data?.[0]?.price?.id) {
    const plan = await Plan.findOne({ stripePriceId: invoice.lines.data[0].price.id })
    if (plan) {
      transaction.planId = plan._id
    }
  }

  await transaction.save()
}

// Handle customer.subscription.updated event
const handleSubscriptionUpdated = async (subscription: Stripe.Subscription): Promise<void> => {
  // Find user by subscription ID
  const user = await User.findOne({ "subscription.subscriptionId": subscription.id })
  if (!user) return

  // Update subscription details
  await User.findByIdAndUpdate(user._id, {
    "subscription.status": subscription.status,
    "subscription.currentPeriodEnd": new Date(subscription.current_period_end * 1000),
    "subscription.cancelAtPeriodEnd": subscription.cancel_at_period_end,
  })

  // If plan changed, update plan ID
  if (subscription.items.data[0]?.price?.id && subscription.items.data[0].price.id !== user.subscription.planId) {
    await User.findByIdAndUpdate(user._id, {
      "subscription.planId": subscription.items.data[0].price.id,
    })
  }
}

// Handle customer.subscription.deleted event
const handleSubscriptionDeleted = async (subscription: Stripe.Subscription): Promise<void> => {
  // Find user by subscription ID
  const user = await User.findOne({ "subscription.subscriptionId": subscription.id })
  if (!user) return

  // Update subscription details
  await User.findByIdAndUpdate(user._id, {
    "subscription.status": "inactive",
    "subscription.subscriptionId": null,
    "subscription.currentPeriodEnd": null,
    "subscription.cancelAtPeriodEnd": false,
  })
}
