import supabase from "../config/supabase.js";

export async function getMyProfile(req, res) {
    try {
        const userId = req.user.userId;
        const [{ data: user, error: userError }, { data: wallet, error: walletError }] = await Promise.all([
            supabase.from("users")
                .select("id,name,email,phone,country,role,is_verified,is_active,referral_code,created_at")
                .eq("id", userId)
                .maybeSingle(),
            supabase.from("wallets")
                .select("id,deposited,profit,bonus,ref_bonus,balance,total_package,active_package,created_at,updated_at")
                .eq("user_id", userId)
                .maybeSingle()
        ]);

        if (userError || walletError) {
            console.error("Profile lookup failed:", userError?.message || walletError?.message);
            return res.status(500).json({ message: "Failed to retrieve your account profile" });
        }

        if (!user) return res.status(404).json({ message: "User not found" });

        return res.status(200).json({ user, wallet: wallet ?? null });
    } catch (error) {
        console.error("Profile error:", error.message);
        return res.status(500).json({ message: "An unexpected error occurred" });
    }
}
