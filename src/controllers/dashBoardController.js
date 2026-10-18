
import supabase from "../config/supabase.js";

export const getDashboardStats = async (req, res) => {
    try {
        const { data, error } = await supabase.rpc(
            "get_admin_dashboard_stats"
        );

        if (error) {
            console.error("Dashboard statistics error:", error.message);

            return res.status(500).json({
                message: "Failed to load dashboard statistics"
            });
        }

        return res.status(200).json({
            message: "Dashboard statistics retrieved successfully",
            stats: data
        });

    } catch (error) {
        console.error("Dashboard error:", error.message);

        return res.status(500).json({
            message: "An unexpected error occurred"
        });
    }
};
