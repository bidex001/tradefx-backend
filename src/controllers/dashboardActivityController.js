
import supabase from "../config/supabase.js";

export const getRecentActivity = async (req, res) => {
    try {
        const [depositsResult, withdrawalsResult, adjustmentsResult] =
            await Promise.all([
                supabase
                    .from("deposits")
                    .select("id, user_id, amount, cryptocurrency, status, created_at")
                    .order("created_at", { ascending: false })
                    .limit(10),

                supabase
                    .from("withdrawals")
                    .select("id, user_id, amount, cryptocurrency, status, created_at")
                    .order("created_at", { ascending: false })
                    .limit(10),

                supabase
                    .from("admin_adjustments")
                    .select("id, admin_id, user_id, field_changed, old_value, new_value, reason, created_at")
                    .order("created_at", { ascending: false })
                    .limit(10)
            ]);

        if (
            depositsResult.error ||
            withdrawalsResult.error ||
            adjustmentsResult.error
        ) {
            console.error(
                "Activity query error:",
                depositsResult.error ||
                withdrawalsResult.error ||
                adjustmentsResult.error
            );

            return res.status(500).json({
                message: "Failed to retrieve recent activity"
            });
        }

        const deposits = depositsResult.data.map((item) => ({
            id: item.id,
            type: "deposit",
            userId: item.user_id,
            amount: item.amount,
            cryptocurrency: item.cryptocurrency,
            status: item.status,
            createdAt: item.created_at
        }));

        const withdrawals = withdrawalsResult.data.map((item) => ({
            id: item.id,
            type: "withdrawal",
            userId: item.user_id,
            amount: item.amount,
            cryptocurrency: item.cryptocurrency,
            status: item.status,
            createdAt: item.created_at
        }));

        const adjustments = adjustmentsResult.data.map((item) => ({
            id: item.id,
            type: "wallet_adjustment",
            userId: item.user_id,
            adminId: item.admin_id,
            fieldChanged: item.field_changed,
            oldValue: item.old_value,
            newValue: item.new_value,
            reason: item.reason,
            createdAt: item.created_at
        }));

        const activity = [
            ...deposits,
            ...withdrawals,
            ...adjustments
        ]
            .sort(
                (a, b) =>
                    new Date(b.createdAt).getTime() -
                    new Date(a.createdAt).getTime()
            )
            .slice(0, 20);

        return res.status(200).json({
            message: "Recent activity retrieved successfully",
            count: activity.length,
            activity
        });

    } catch (error) {
        console.error("Recent activity error:", error.message);

        return res.status(500).json({
            message: "An unexpected error occurred"
        });
    }
};
