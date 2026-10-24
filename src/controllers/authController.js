import supabase from "../config/supabase.js";
import { hashPassword,comparePassword } from "../utilis/password.js";
import { generateToken } from "../utilis/token.js";
import { createHash, randomBytes } from "node:crypto";
import { sendAuthEmail } from "../utilis/email.js";
import { notifyAdminsByEmail } from "../utilis/adminEmailNotifications.js";

const hashActionToken = (token) => createHash("sha256").update(token).digest("hex");
const frontendUrl = () => (process.env.FRONTEND_URL || "https://www.realcapitaltrading.com").split(",")[0].trim().replace(/\/$/, "");

async function issueActionToken(user, type) {
    const { error: clearError } = await supabase.from("auth_action_tokens").delete().eq("user_id", user.id).eq("purpose", type);
    if (clearError) throw clearError;
    const rawToken = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const { error } = await supabase.from("auth_action_tokens").insert({
        user_id: user.id,
        token_hash: hashActionToken(rawToken),
        purpose: type,
        expires_at: expiresAt,
    });
    if (error) throw error;
    const link = type === "verify_email"
        ? `${frontendUrl()}/verify-email?token=${rawToken}`
        : `${frontendUrl()}/reset?token=${rawToken}`;
    await sendAuthEmail(user.email, type === "verify_email" ? "Verify your email" : "Reset your password",
        type === "verify_email" ? `Confirm your email address by opening this link: ${link}` : `Reset your password by opening this link: ${link}`);
}

async function consumeActionToken(rawToken, purpose) {
    if (typeof rawToken !== "string" || rawToken.length < 32 || rawToken.length > 200) return null;
    const { data, error } = await supabase.from("auth_action_tokens").select("id,user_id,expires_at")
        .eq("token_hash", hashActionToken(rawToken)).eq("purpose", purpose).maybeSingle();
    if (error) throw error;
    if (!data || new Date(data.expires_at).getTime() <= Date.now()) return null;
    const { data: consumed, error: deleteError } = await supabase.from("auth_action_tokens").delete().eq("id", data.id).select("id").maybeSingle();
    if (deleteError) throw deleteError;
    if (!consumed) return null;
    return data;
}




export async function signup(req, res) {
    try {
        const {
            name,
            email,
            phone,
            country,
            password,
            referralCode
        } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "Name, email and password are required"
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        // 1. Check whether the email already exists
        const {
            data: existingUser,
            error: existingUserError
        } = await supabase
            .from("users")
            .select("id")
            .eq("email", normalizedEmail)
            .maybeSingle();

        if (existingUserError) {
            return res.status(500).json({
                message: "Could not check existing user"
            });
        }

        if (existingUser) {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        // 2. Find the referring user, if a code was supplied
        let referredBy = null;
        let referringUser = null;

        if (referralCode && referralCode.trim()) {
            const normalizedReferralCode =
                referralCode.trim().toUpperCase();

            const {
                data: referrer,
                error: referralError
            } = await supabase
                .from("users")
                .select("id,name,email")
                .eq("referral_code", normalizedReferralCode)
                .eq("role", "user")
                .eq("is_active", true)
                .maybeSingle();

            if (referralError) {
                return res.status(500).json({
                    message: "Could not verify referral code"
                });
            }

            if (!referrer) {
                return res.status(400).json({
                    message: "Invalid referral code"
                });
            }

            referredBy = referrer.id;
            referringUser = referrer;
        }

        // 3. Hash the password
        const hashedPassword = await hashPassword(password);

        // 4. Generate a referral code for the new user
        const referralCodeForNewUser =
            Math.random().toString(36).substring(2, 10).toUpperCase();

        // 5. Create the user account
        const {
            data: user,
            error: userError
        } = await supabase
            .from("users")
            .insert({
                name: name.trim(),
                email: normalizedEmail,
                phone: phone || null,
                country: country || null,
                password: hashedPassword,
                is_verified: false,
                role: "user",
                referral_code: referralCodeForNewUser,
                referred_by: referredBy
            })
            .select(
                "id, name, email, phone, country, role, referral_code, referred_by"
            )
            .single();

        if (userError) {
            return res.status(500).json({
                message: "Could not create user",
                error: userError.message
            });
        }

        // 6. Create the user's wallet
        const { error: walletError } = await supabase
            .from("wallets")
            .insert({
                user_id: user.id
            });

        if (walletError) {
            console.error("Wallet creation error:", walletError.message);

            return res.status(500).json({
                message: "User created but wallet creation failed"
            });
        }

        if (referredBy) {
            await notifyAdminsByEmail(
                "New referral signup",
                `A new user signed up using a referral code.\n\nNew user: ${user.name}\nNew user email: ${user.email}\nReferral code used: ${referralCode.trim().toUpperCase()}\nReferrer: ${referringUser?.name || "Unavailable"}\nReferrer email: ${referringUser?.email || "Unavailable"}`
            );
        }

        await notifyAdminsByEmail(
            "New user registered",
            `A new user created an account.\n\nName: ${user.name}\nEmail: ${user.email}\nCountry: ${user.country || "Not provided"}\nUser ID: ${user.id}`
        );

        try {
            await issueActionToken(user, "verify_email");
        } catch (emailError) {
            console.error("Verification email could not be sent:", emailError.message);
            return res.status(201).json({
                message: "Account created, but the verification email could not be sent. Use the verification page to request another email.",
                user,
                verificationEmailSent: false
            });
        }

        return res.status(201).json({
            message: "Account created. Check your email for a verification link before signing in.",
            user,
            verificationEmailSent: true
        });

    } catch (error) {
        console.error("Signup error:", error.message);

        return res.status(500).json({
            message: "Something went wrong"
        });
    }
}




export async function login(req, res) {

    try {

        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "email and password is required"
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const { data: user, error } = await supabase
            .from("users")
            .select("*")
            .eq("email", normalizedEmail)
            .maybeSingle();

        if (error) {
            return res.status(500).json({
                message: "could not find user",
                error: error.message
            });
        }

        if (!user) {
            return res.status(401).json({
                message: "invalid email or password"
            });
        }

        if (!user.is_verified) {
            return res.status(403).json({
                message: "Please verify your email before signing in.",
                code: "EMAIL_NOT_VERIFIED"
            });
        }

        // Check if the account is active
        if (!user.is_active) {
            return res.status(403).json({
                message: "your account has been suspended contact support"
            });
        }

        const passwordMatch = await comparePassword(
            password,
            user.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "invalid email or password"
            });
        }

        const token = generateToken(user);

        await notifyAdminsByEmail(
            "User signed in",
            `A user signed in successfully.\n\nName: ${user.name}\nEmail: ${user.email}\nUser ID: ${user.id}`
        );

        return res.status(200).json({
            message: "login successful",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                country: user.country,
                role: user.role,
                referral_code: user.referral_code
            }
        });

    } catch (error) {

        return res.status(500).json({
            message: "something went wrong",
            error: error.message
        });

    }
}

export async function requestPasswordReset(req, res) {
    const email = typeof req.body?.email === "string" ? req.body.email.toLowerCase().trim() : "";
    if (!email) return res.status(400).json({ message: "Email is required." });
    try {
        const { data: user, error } = await supabase.from("users").select("id,email,is_verified").eq("email", email).maybeSingle();
        if (error) throw error;
        if (user && !user.is_verified) {
            return res.status(403).json({ message: "Your email is not verified. Verify your email before requesting a password reset.", code: "EMAIL_NOT_VERIFIED" });
        }
        if (user?.is_verified) await issueActionToken(user, "reset_password");
        return res.json({ message: "If an eligible account exists, password reset instructions will be sent shortly." });
    } catch (error) {
        console.error("Password reset request failed:", error.message);
        return res.status(500).json({ message: "Could not process the request right now." });
    }
}

export async function resetPassword(req, res) {
    const { token, password } = req.body || {};
    if (typeof password !== "string" || password.length < 8 || password.length > 128) return res.status(400).json({ message: "Password must be between 8 and 128 characters." });
    try {
        const action = await consumeActionToken(token, "reset_password");
        if (!action) return res.status(400).json({ message: "This reset link is invalid or has expired. Request a new one." });
        const { data: user, error: userError } = await supabase.from("users").select("is_verified").eq("id", action.user_id).maybeSingle();
        if (userError) throw userError;
        if (!user?.is_verified) return res.status(403).json({ message: "Your email is not verified. Verify your email before resetting your password.", code: "EMAIL_NOT_VERIFIED" });
        const { error } = await supabase.from("users").update({ password: await hashPassword(password) }).eq("id", action.user_id);
        if (error) throw error;
        await supabase.from("auth_action_tokens").delete().eq("user_id", action.user_id).eq("purpose", "reset_password");
        return res.json({ message: "Password updated. You can now sign in." });
    } catch (error) {
        console.error("Password reset failed:", error.message);
        return res.status(500).json({ message: "Could not reset the password right now." });
    }
}

export async function verifyEmail(req, res) {
    try {
        const action = await consumeActionToken(req.query.token, "verify_email");
        if (!action) return res.status(400).json({ message: "This verification link is invalid or has expired. Request a new one." });
        const { error } = await supabase.from("users").update({ is_verified: true }).eq("id", action.user_id);
        if (error) throw error;
        await supabase.from("auth_action_tokens").delete().eq("user_id", action.user_id).eq("purpose", "verify_email");
        return res.json({ message: "Email verified. You can now sign in." });
    } catch (error) {
        console.error("Email verification failed:", error.message);
        return res.status(500).json({ message: "Could not verify your email right now." });
    }
}

export async function resendVerification(req, res) {
    const email = typeof req.body?.email === "string" ? req.body.email.toLowerCase().trim() : "";
    if (!email) return res.status(400).json({ message: "Email is required." });
    try {
        const { data: user, error } = await supabase.from("users").select("id,email,is_verified").eq("email", email).maybeSingle();
        if (error) throw error;
        if (user && !user.is_verified) await issueActionToken(user, "verify_email");
        return res.json({ message: "If the address belongs to an unverified account, a verification email has been sent." });
    } catch (error) {
        console.error("Verification resend failed:", error.message);
        return res.status(500).json({ message: "Could not process the request right now." });
    }
}

