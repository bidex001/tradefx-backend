import supabase from "../config/supabase.js";
import { createNotification } from "../utilis/notifications.js";
import { notifyAdminsByEmail } from "../utilis/adminEmailNotifications.js";

const supportedCryptocurrencies = new Set(["bitcoin", "ethereum", "litecoin"]);

export async function createWithdrawal(req, res) {
    try {
        const { amount, cryptocurrency, wallet_address } = req.body;

        if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
            return res.status(400).json({ message: "amount must be a number greater than zero" });
        }

        if (typeof cryptocurrency !== "string" || !cryptocurrency.trim()) {
            return res.status(400).json({ message: "cryptocurrency is required" });
        }

        const coin = cryptocurrency.trim().toLowerCase();
        if (!supportedCryptocurrencies.has(coin)) {
            return res.status(400).json({
                message: "cryptocurrency must be Bitcoin, Ethereum, or Litecoin"
            });
        }

        if (typeof wallet_address !== "string" || !wallet_address.trim()) {
            return res.status(400).json({ message: "wallet_address is required" });
        }

        const { data: withdrawal, error } = await supabase.from("withdrawals").insert({
            user_id: req.user.userId,
            amount,
            cryptocurrency: coin,
            wallet_address: wallet_address.trim(),
            status: "pending"
        }).select().single();

        if (error) {
            console.error("Failed to create withdrawal request:", error);
            return res.status(500).json({ message: "Failed to submit withdrawal request" });
        }

        await createNotification({
            userId: req.user.userId,
            title: "Withdrawal submitted",
            message: `Your ${coin} withdrawal request for ${amount} is pending review. No funds have been sent.`,
            type: "withdrawal",
        });

        const { data: requester } = await supabase.from("users")
            .select("name,email")
            .eq("id", req.user.userId)
            .maybeSingle();
        await notifyAdminsByEmail(
            "New withdrawal request",
            `A user submitted a withdrawal request for review.\n\nName: ${requester?.name || "Unavailable"}\nEmail: ${requester?.email || "Unavailable"}\nAmount: ${amount} ${coin.toUpperCase()}\nDestination address: ${wallet_address.trim()}\nRequest ID: ${withdrawal.id}\nStatus: ${withdrawal.status}`
        );

        return res.status(201).json({
            message: "Your withdrawal request has been recorded and is pending review. No funds have been sent.",
            withdrawal
        });
    } catch (error) {
        console.error("Failed to create withdrawal request:", error);
        return res.status(500).json({ message: "Server error" });
    }
}

export async function getMyWithdrawals(req, res) {
    try {
        const { data, error } = await supabase.from("withdrawals")
            .select("*")
            .eq("user_id", req.user.userId)
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Failed to fetch withdrawal requests:", error);
            return res.status(500).json({ message: "Failed to fetch withdrawal history" });
        }

        return res.status(200).json({
            message: "Withdrawal history fetched successfully",
            withdrawals: data
        });
    } catch (error) {
        console.error("Failed to fetch withdrawal requests:", error);
        return res.status(500).json({ message: "Server error" });
    }
}

export async function getMyWithdrawal(req, res) {
    try {
        const { data, error } = await supabase.from("withdrawals")
            .select("*")
            .eq("id", req.params.id)
            .eq("user_id", req.user.userId)
            .maybeSingle();

        if (error) {
            console.error("Failed to fetch withdrawal request:", error);
            return res.status(500).json({ message: "Failed to fetch withdrawal request" });
        }

        if (!data) {
            return res.status(404).json({ message: "Withdrawal request not found" });
        }

        return res.status(200).json({ withdrawal: data });
    } catch (error) {
        console.error("Failed to fetch withdrawal request:", error);
        return res.status(500).json({ message: "Server error" });
    }
}
