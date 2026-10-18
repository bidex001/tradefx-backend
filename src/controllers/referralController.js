
import supabase from "../config/supabase.js";

export const getMyReferrals = async (req, res) => {
    try {
        const { data: referrals, error } = await supabase
            .from("users")
            .select("id, name, created_at, is_active")
            .eq("referred_by", req.user.userId)
            .order("created_at", { ascending: false });

        if (error) {
            return res.status(500).json({
                message: "Failed to fetch referrals"
            });
        }

        return res.status(200).json({
            message: "Referrals retrieved successfully",
            count: referrals.length,
            referrals
        });
    } catch (error) {
        console.error("Referrals error:", error.message);

        return res.status(500).json({
            message: "Something went wrong"
        });
    }
};

export const getReferralSummary = async (req, res) => {
    try {
        const { data: user, error: userError } = await supabase
            .from("users")
            .select("referral_code")
            .eq("id", req.user.userId)
            .single();

        if (userError || !user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const { count, error: countError } = await supabase
            .from("users")
            .select("id", { count: "exact", head: true })
            .eq("referred_by", req.user.userId);

        if (countError) {
            return res.status(500).json({
                message: "Failed to count referrals"
            });
        }

        const { data: wallet, error: walletError } = await supabase
            .from("wallets")
            .select("ref_bonus")
            .eq("user_id", req.user.userId)
            .single();

        if (walletError || !wallet) {
            return res.status(500).json({
                message: "Failed to fetch referral bonus"
            });
        }

        // Replace this with your real frontend signup URL
        const frontendUrl = process.env.FRONTEND_URL;

        const referralLink = frontendUrl
            ? `${frontendUrl.replace(/\/$/, "")}/register?ref=${encodeURIComponent(user.referral_code)}`
            : null;

        return res.status(200).json({
            message: "Referral summary retrieved successfully",
            referralCode: user.referral_code,
            referralLink,
            totalReferrals: count ?? 0,
            referralBonus: wallet.ref_bonus
        });
    } catch (error) {
        console.error("Referral summary error:", error.message);

        return res.status(500).json({
            message: "Something went wrong"
        });
    }
};
