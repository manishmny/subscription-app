import type { Response, NextFunction } from "express"
import User from "../models/User"
import { createError } from "../utils/error"
import stripe from "../utils/stripe"
import type { AuthenticatedRequest } from "../types"

interface UpdateProfileRequestBody {
  name?: string
  email?: string
}

interface ChangePasswordRequestBody {
  currentPassword: string
  newPassword: string
}

interface UpdateUserRequestBody {
  name?: string
  email?: string
  role?: "user" | "admin"
}

// Get user profile
export const getUserProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user

    res.status(200).json({
      success: true,
      user,
    })
  } catch (error) {
    next(error)
  }
}

// Update user profile
export const updateUserProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { name, email } = req.body as UpdateProfileRequestBody
    const userId = req.user?._id

    // Check if email is being changed and if it's already in use
    if (email && email !== req.user?.email) {
      const existingUser = await User.findOne({ email })
      if (existingUser) {
        return next(createError(400, "Email is already in use"))
      }
    }

    // Update user
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: { name, email } },
      { new: true, runValidators: true },
    ).select("-password")

    if (!updatedUser) {
      return next(createError(404, "User not found"))
    }

    // Update Stripe customer if email changed
    if (email && email !== req.user?.email && req.user?.stripeCustomerId) {
      await stripe.customers.update(req.user.stripeCustomerId, {
        email,
        name: name || req.user.name,
      })
    }

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: updatedUser,
    })
  } catch (error) {
    next(error)
  }
}

// Change password
export const changePassword = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body as ChangePasswordRequestBody
    const userId = req.user?._id

    // Get user with password
    const user = await User.findById(userId)

    if (!user) {
      return next(createError(404, "User not found"))
    }

    // Verify current password
    const isPasswordValid = await user.comparePassword(currentPassword)
    if (!isPasswordValid) {
      return next(createError(401, "Current password is incorrect"))
    }

    // Update password
    user.password = newPassword
    await user.save()

    res.status(200).json({
      success: true,
      message: "Password changed successfully",
    })
  } catch (error) {
    next(error)
  }
}

// Delete user account
export const deleteAccount = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?._id
    const user = await User.findById(userId)

    if (!user) {
      return next(createError(404, "User not found"))
    }

    // Cancel subscription if exists
    if (user.subscription.subscriptionId) {
      try {
        await stripe.subscriptions.cancel(user.subscription.subscriptionId)
      } catch (error) {
        console.error("Error canceling subscription:", error)
        // Continue with account deletion even if subscription cancellation fails
      }
    }

    // Delete Stripe customer if exists
    if (user.stripeCustomerId) {
      try {
        await stripe.customers.del(user.stripeCustomerId)
      } catch (error) {
        console.error("Error deleting Stripe customer:", error)
        // Continue with account deletion even if Stripe customer deletion fails
      }
    }

    // Delete user
    await User.findByIdAndDelete(userId)

    res.status(200).json({
      success: true,
      message: "Account deleted successfully",
    })
  } catch (error) {
    next(error)
  }
}

// Admin: Get all users
export const getAllUsers = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const users = await User.find().select("-password")

    res.status(200).json({
      success: true,
      count: users.length,
      users,
    })
  } catch (error) {
    next(error)
  }
}

// Admin: Get user by ID
export const getUserById = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params

    const user = await User.findById(id).select("-password")

    if (!user) {
      return next(createError(404, "User not found"))
    }

    res.status(200).json({
      success: true,
      user,
    })
  } catch (error) {
    next(error)
  }
}

// Admin: Update user
export const updateUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params
    const { name, email, role } = req.body as UpdateUserRequestBody

    const user = await User.findByIdAndUpdate(
      id,
      { $set: { name, email, role } },
      { new: true, runValidators: true },
    ).select("-password")

    if (!user) {
      return next(createError(404, "User not found"))
    }

    res.status(200).json({
      success: true,
      message: "User updated successfully",
      user,
    })
  } catch (error) {
    next(error)
  }
}

// Admin: Delete user
export const deleteUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params

    const user = await User.findById(id)

    if (!user) {
      return next(createError(404, "User not found"))
    }

    // Cancel subscription if exists
    if (user.subscription.subscriptionId) {
      try {
        await stripe.subscriptions.cancel(user.subscription.subscriptionId)
      } catch (error) {
        console.error("Error canceling subscription:", error)
      }
    }

    // Delete Stripe customer if exists
    if (user.stripeCustomerId) {
      try {
        await stripe.customers.del(user.stripeCustomerId)
      } catch (error) {
        console.error("Error deleting Stripe customer:", error)
      }
    }

    // Delete user
    await User.findByIdAndDelete(id)

    res.status(200).json({
      success: true,
      message: "User deleted successfully",
    })
  } catch (error) {
    next(error)
  }
}
