
import supabase from "../config/supabase.js";

export const getNotifications = async (req, res) => {
  try {
    const userId = req.user.userId;

    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Get notifications error:", error.message);
      return res.status(500).json({
        message: "Failed to retrieve notifications",
      });
    }

    return res.status(200).json({
      message: "Notifications retrieved successfully",
      count: data.length,
      unreadCount: data.filter((item) => !item.is_read).length,
      notifications: data,
    });
  } catch (error) {
    console.error("Notifications error:", error);
    return res.status(500).json({
      message: "An unexpected error occurred",
    });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { id } = req.params;

    const { data, error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id)
      .eq("user_id", userId)
      .select("id, is_read")
      .maybeSingle();

    if (error) {
      console.error("Mark notification read error:", error.message);
      return res.status(500).json({
        message: "Failed to update notification",
      });
    }

    if (!data) {
      return res.status(404).json({
        message: "Notification not found",
      });
    }

    return res.status(200).json({
      message: "Notification marked as read",
      notification: data,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "An unexpected error occurred",
    });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    const userId = req.user.userId;

    const { data, error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId)
      .eq("is_read", false)
      .select("id");

    if (error) {
      console.error("Mark all notifications read error:", error.message);
      return res.status(500).json({
        message: "Failed to update notifications",
      });
    }

    return res.status(200).json({
      message: "Notifications marked as read",
      updatedCount: data.length,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "An unexpected error occurred",
    });
  }
};
