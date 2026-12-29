import express, { type Express } from "express"
import cors from "cors"
import mongoose from "mongoose"
import dotenv from "dotenv"
import {authRoutes, subscriptionRoutes, userRoutes, webhookRoutes} from "./routes"
import { errorHandler } from "./middleware/errorHandler"

// Load environment variables
dotenv.config()

// Create Express app
const app: Express = express()
const PORT = process.env.PORT || 5000

// Middleware
app.use(cors())

// Special handling for Stripe webhooks (needs raw body)
app.use("/api/webhooks/stripe", express.raw({ type: "application/json" }))

// Regular JSON parsing for other routes
app.use(express.json())

// Connect to MongoDB
mongoose
  .connect(process.env.MONGODB_URI as string)
  .then(() => console.log("Connected to MongoDB"))
  .catch((err) => console.error("MongoDB connection error:", err))

// Routes
app.use("/api/auth", authRoutes)
app.use("/api/users", userRoutes)
app.use("/api/subscriptions", subscriptionRoutes)
app.use("/api/webhooks", webhookRoutes)

// Health check route
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" })
})

// Error handling middleware
app.use(errorHandler)

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})

export default app
