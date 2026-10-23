
import supabase from "../config/supabase.js";
import { createNotification } from "../utilis/notifications.js";
import { notifyAdminsByEmail } from "../utilis/adminEmailNotifications.js";

// GET /api/user/packages
export const getPackages = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from("packages")
            .select("*")
            .eq("is_active", true)
            .order("minimum_amount", { ascending: true });

        if (error) {
            console.error("Get packages error:", error.message);

            return res.status(500).json({
                message: "Failed to retrieve packages",
            });
        }

        return res.status(200).json({
            message: "Packages retrieved successfully",
            count: data.length,
            packages: data,
        });
    } catch (error) {
        console.error("Package controller error:", error);

        return res.status(500).json({
            message: "An unexpected error occurred",
        });
    }
};

// POST /api/user/packages/activate
export const activatePackage = async (req, res) => {
    try {
        const userId = req.user.userId;
        const { packageId, amount } = req.body;

        if (!packageId || amount === undefined ||
            amount === null || amount === "") {
            return res.status(400).json({
                message: "Package ID and amount are required",
            });
        }

        const numericAmount = Number(amount);

        if (
            !Number.isFinite(numericAmount) ||
            numericAmount <= 0
        ) {
            return res.status(400).json({
                message: "Enter a valid package amount",
            });
        }

        const { data, error } = await supabase.rpc(
            "activate_package",
            {
                p_user_id: userId,
                p_package_id: packageId,
                p_amount: numericAmount,
            }
        );

        if (error) {
            console.error("Activate package error:", error.message);

            const message = error.message || "";

            if (message.includes("Insufficient wallet balance")) {
                return res.status(400).json({
                    message: "Insufficient wallet balance",
                });
            }

            if (
                message.includes("Amount must be between") ||
                message.includes("valid package amount")
            ) {
                return res.status(400).json({
                    message: "The amount is outside the allowed range",
                });
            }

            if (
                message.includes("Package not found") ||
                message.includes("Package not found or inactive")
            ) {
                return res.status(404).json({
                    message: "Package not found or inactive",
                });
            }

            if (
                message.includes("User wallet not found")
            ) {
                return res.status(404).json({
                    message: "User wallet not found",
                });
            }

            return res.status(500).json({
                message: "Package activation failed",
            });
        }

        await createNotification({
            userId,
            title: "Package activated",
            message: "Your package was successfully activated.",
            type: "package",
        });

        const { data: requester } = await supabase.from("users")
            .select("name,email")
            .eq("id", userId)
            .maybeSingle();
        await notifyAdminsByEmail(
            "User transaction: package activation",
            `A user activated a package.\n\nName: ${requester?.name || "Unavailable"}\nEmail: ${requester?.email || "Unavailable"}\nPackage ID: ${packageId}\nAmount: ${numericAmount}\nDetails: ${JSON.stringify(data)}`
        );

        return res.status(201).json(data);
    } catch (error) {
        console.error("Activate package controller error:", error);

        return res.status(500).json({
            message: "An unexpected error occurred",
        });
    }
};


export const expirePackages = async (req, res) => {
  try {
    const expirationTime = new Date().toISOString();
    const { data: activeCandidates, error: candidatesError } = await supabase
      .from("user_packages")
      .select("id, user_id, status")
      .lte("expires_at", expirationTime);

    if (candidatesError) {
      console.error("Failed to find packages due for expiration:", candidatesError.message);
    }

    const { data, error } = await supabase.rpc(
      "expire_user_packages"
    );

    if (error) {
      console.error("Expire packages error:", error.message);
      return res.status(500).json({
        message: "Failed to expire packages",
      });
    }

    // The RPC's SQL definition is not in this repository. Compare due rows
    // before and after the RPC without assuming its terminal status value.
    // Rows whose state already changed on an earlier call are not notified again.
    for (const candidate of activeCandidates ?? []) {
      const { data: updatedPackage, error: packageError } = await supabase
        .from("user_packages")
        .select("status")
        .eq("id", candidate.id)
        .maybeSingle();

      if (packageError) {
        console.error("Could not verify package expiration:", packageError.message);
        continue;
      }

      if (updatedPackage && updatedPackage.status !== candidate.status) {
        await createNotification({
          userId: candidate.user_id,
          title: "Package expired",
          message: "One of your packages has expired.",
          type: "package",
        });
      }
    }

    return res.status(200).json({
      message: "Package expiration check completed",
      expiredCount: data,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Unexpected error",
    });
  }
};
