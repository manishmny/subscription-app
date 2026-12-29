import express from "express"
import {
  getUserProfile,
  updateUserProfile,
  changePassword,
  deleteAccount,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
} from "../controllers/userController"
import { verifyToken, verifyAdmin } from "../middleware/auth"

const router = express.Router()

// User routes
router.get("/profile", verifyToken, getUserProfile)
router.put("/profile", verifyToken, updateUserProfile)
router.put("/change-password", verifyToken, changePassword)
router.delete("/account", verifyToken, deleteAccount)

// Admin routes
router.get("/", verifyToken, verifyAdmin, getAllUsers)
router.get("/:id", verifyToken, verifyAdmin, getUserById)
router.put("/:id", verifyToken, verifyAdmin, updateUser)
router.delete("/:id", verifyToken, verifyAdmin, deleteUser)

export default router
