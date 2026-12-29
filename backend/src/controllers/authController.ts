import type { Request, Response, NextFunction } from "express"
import jwt from "jsonwebtoken"
import User from "../models/User"
import { createError } from "../utils/error"
import stripe from "../utils/stripe"
import type { AuthenticatedRequest } from "../types"

interface RegisterRequestBody {
  name: string
  email: string
  password: string
}

interface LoginRequestBody {
  email: string
  password: string
}

// Register a new user
export const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { name, email, password } = req.body as RegisterRequestBody

    // Check if user already exists
    const existingUser = await User.findOne({ email })
    if (existingUser) {
      return next(createError(400, "User with this email already exists"))
    }

    // Create Stripe customer
    // const customer = await stripe.customers.create({
    //   email,
    //   name,
    //   metadata: {
    //     userId: "pending", // Will update after user is created
    //   },
    // })

    // Create new user
    const newUser = new User({
      name,
      email,
      password,
      // stripeCustomerId: customer.id,
    })

    const savedUser = await newUser.save()

    // Update Stripe customer with actual userId
    // await stripe.customers.update(customer.id, {
    //   metadata: {
    //     userId: savedUser._id.toString(),
    //   },
    // })

    // Remove password from response
    const userWithoutPassword = savedUser.toObject()
    delete (userWithoutPassword as { password?: string }).password

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      user: userWithoutPassword,
    })
  } catch (error) {
    next(error)
  }
}

// Login user
export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, password } = req.body as LoginRequestBody

    // Find user by email
    const user = await User.findOne({ email })
    if (!user) {
      return next(createError(401, "Invalid email or password"))
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password)
    if (!isPasswordValid) {
      return next(createError(401, "Invalid email or password"))
    }

    // Generate JWT token
    const token = jwt.sign({ userId: user._id, email: user.email, role: user.role }, process.env.JWT_SECRET as string, {
      expiresIn: "7d",
    })

    // Remove password from response
    const userWithoutPassword = user.toObject()
    delete (userWithoutPassword as { password?: string }).password

    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: userWithoutPassword,
    })
  } catch (error) {
    next(error)
  }
}

// Get current user
export const getCurrentUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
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
