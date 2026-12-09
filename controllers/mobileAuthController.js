import jwt from "jsonwebtoken";
import User from "../models/users.js";

const createAccessToken = (userId) =>
  jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );

const publicUser = (user) => ({
  id: user._id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  phone: user.phone,
  role: user.role,
  profileImage: user.profileImage,
  isVerified: user.isVerified,
  isActive: user.isActive,
});

/**
 * Native mobile sign-in.
 *
 * The web login endpoint continues to issue its existing HTTP-only cookie.
 * This endpoint returns the same short-lived access JWT in the response body
 * so the native app can keep it in iOS Keychain / Android Keystore via
 * Expo SecureStore.
 */
export const mobileLogin = async (req, res) => {
  try {
    const email = String(req.body.email || "").toLowerCase().trim();
    const password = req.body.password;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const user = await User.findOne({ email }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated.",
      });
    }

    const passwordIsValid = await user.comparePassword(password);

    if (!passwordIsValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email address before logging in.",
        emailVerificationRequired: true,
      });
    }

    user.lastLogin = new Date();
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      accessToken: createAccessToken(user._id),
      tokenType: "Bearer",
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Mobile login error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to log in. Please try again.",
    });
  }
};
