
import supabase from "../config/supabase.js";

export const getMyPackages = async (req, res) => {
  try {
    // Get the logged-in user's ID from authentication
    const userId = req.user.userId;

    const { data, error } = await supabase
      .from("user_packages")
      .select(`
        id,
        user_id,
        package_id,
        amount,
        currency,
        gift_bonus_amount,
        status,
        started_at,
        expires_at,
        created_at,
        packages (
          id,
          name,
          minimum_amount,
          maximum_amount,
          gift_bonus,
          duration_days
        )
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Get my packages error:", error.message);

      return res.status(500).json({
        message: "Failed to retrieve your packages",
      });
    }

    return res.status(200).json({
      message: "Your packages retrieved successfully",
      count: data.length,
      packages: data,
    });
  } catch (error) {
    console.error("My packages controller error:", error);

    return res.status(500).json({
      message: "An unexpected error occurred",
    });
  }
};
