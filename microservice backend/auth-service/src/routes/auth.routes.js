import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import multer from "multer";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import { v2 as cloudinary } from "cloudinary";
import { register, login, me, changePassword, updateProfileImage, updateBannerImage, verifyToken, setApprovedMentorRole, refreshSession, logout, logoutAll } from "../controllers/auth.controller.js";
import {
  initiateGoogleAuth,
  handleGoogleCallback,
  handleGoogleCredential,
  initiateGitHubAuth,
  handleGitHubCallback,
} from "../controllers/oauth.controller.js";
import { protect } from "../middleware/auth.middleware.js";
import { exchangeSupabaseSession, supabaseAuthRequest } from "../controllers/supabase.controller.js";

dotenv.config({
  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../.env"),
});
dotenv.config();

const router = express.Router();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: "code-campus/profiles",
    allowed_formats: ["jpg", "png", "jpeg", "webp"],
    transformation: [{ width: 400, height: 400, crop: "limit", quality: "auto", fetch_format: "auto" }],
  },
});

const upload = multer({ storage });

router.post("/register", register);
router.patch("/internal/users/:id/role", setApprovedMentorRole);
router.post("/login", login);
// Supabase Auth actions (password, signup, OTP, recovery, MFA, OAuth, session updates).
router.post("/supabase", supabaseAuthRequest);
router.post("/supabase/exchange", exchangeSupabaseSession);
router.post("/refresh", refreshSession);
router.post("/logout", logout);
router.post("/logout-all", protect, logoutAll);
router.put("/password", protect, changePassword);
router.get("/me", protect, me);
router.post("/profile-image", protect, upload.single("profileImage"), updateProfileImage);
router.post("/banner-image", protect, upload.single("bannerImage"), updateBannerImage);
router.post("/update-profile-image", protect, upload.single("image"), updateProfileImage);
router.get("/verify", verifyToken);

// ── OAuth Routes ───────────────────────────────────────────────────────────
router.get("/google", initiateGoogleAuth);
router.get("/google/callback", handleGoogleCallback);
router.post("/google/credential", handleGoogleCredential);
router.get("/github", initiateGitHubAuth);
router.get("/github/callback", handleGitHubCallback);

export default router;
