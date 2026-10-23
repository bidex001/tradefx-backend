import supabase from "../config/supabase.js";
import { createNotification } from "../utilis/notifications.js";
import { notifyAdminsByEmail } from "../utilis/adminEmailNotifications.js";

const MINIMUM_BITCOIN_DEPOSIT = 0.0003;

export async function getDepositSettings(req, res) {
    try {
        const { data, error } = await supabase.from("deposit_settings")
            .select("cryptocurrency,wallet_address,minimum_amount,maximum_amount")
            .eq("is_active", true)
            .order("cryptocurrency", { ascending: true });

        if (error) {
            console.error("Failed to load deposit settings:", error.message);
            return res.status(500).json({ message: "Failed to load available deposit methods" });
        }

        return res.status(200).json({ settings: data });
    } catch (error) {
        console.error("Deposit settings error:", error.message);
        return res.status(500).json({ message: "An unexpected error occurred" });
    }
}

export async function createDeposit(req, res) {
    try {
        const { amount, cryptocurrency, transaction_hash } = req.body

        if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
            return res.status(400).json({
                message: 'amount must be greater than zero'
            })
        }

        if (typeof cryptocurrency !== 'string' || !cryptocurrency.trim()) {
            return res.status(400).json({
                message: 'cryptocurrency is required'
            })
        }

        const coin = cryptocurrency.trim().toLowerCase()

        // Find the active deposit address configured by admin

        const { data: setting, error: settingError } = await supabase.from('deposit_settings')
            .select('*').eq('cryptocurrency', coin)
            .eq('is_active', true)
            .maybeSingle()

        if (settingError) {
            console.error('Failed to load deposit settings:', settingError)
            return res.status(500).json({
                message: "Failed to load deposit settings"
            });
        }

        if (!setting) {
            return res.status(400).json({
                message: "Deposits are not available for this cryptocurrency"
            });
        }


        const configuredMinimum = Number(setting.minimum_amount) || 0;
        const minimumAmount = coin === 'bitcoin'
            ? Math.max(configuredMinimum, MINIMUM_BITCOIN_DEPOSIT)
            : configuredMinimum;

        if (amount < minimumAmount) {
            return res.status(400).json({
                message: `minimum deposit is ${minimumAmount} ${coin}`
            })
        }

        if (setting.maximum_amount !== null && amount > Number(setting.maximum_amount)) {
            return res.status(400).json({
                message: `Maximum deposit is ${setting.maximum_amount}`
            });
        }

        const { data: deposit, error } = await supabase.from('deposits').insert({
            user_id: req.user.userId,
            amount,
            cryptocurrency: coin,
            wallet_address: setting.wallet_address,
            transaction_hash: transaction_hash?.trim() || null
        }).select().single()

        if (error) {
            return res.status(500).json({
                message: "Failed to submit deposit",
                error: error.message
            });
        }

        await createNotification({
            userId: req.user.userId,
            title: "Deposit submitted",
            message: `Your ${coin} deposit request for ${amount} has been submitted for review.`,
            type: "deposit",
        });

        const { data: depositor } = await supabase.from("users")
            .select("name,email")
            .eq("id", req.user.userId)
            .maybeSingle();
        await notifyAdminsByEmail(
            "New deposit request",
            `A user submitted a deposit request.\n\nName: ${depositor?.name || "Unavailable"}\nEmail: ${depositor?.email || "Unavailable"}\nAmount: ${amount} ${coin.toUpperCase()}\nDeposit address: ${setting.wallet_address}\nTransaction hash: ${transaction_hash?.trim() || "Not provided"}\nRequest ID: ${deposit.id}`
        );

        return res.status(201).json({
            message: "Deposit request submitted for review",
            deposit
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Server error"
        });
    }
}

export async function getMyDeposit(req, res) {
    try {
        const { data, error } = await supabase.from('deposits')
            .select('*')
            .eq('user_id', req.user.userId)
            .order('created_at', { ascending: false })

        if (error) {
            return res.status(500).json({
                message: 'failed to fetch deposit'
            })
        }

        return res.status(200).json({
            message: 'deposited history fetched successfully',
            deposits: data
        })
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Server error"
        });
    }
}

// ADMIN: View all deposit requests
export async function getAllDeposits(req, res) {
    try {
        const { data, error } = await supabase.from('deposits')
            .select(`*,users(
            id,name,email
        )`)
            .order('created_at', { ascending: false })

        if (error) {
            return res.status(500).json({
                message: 'failed to fetch deposit',
                error: error.message
            })
        }

        return res.status(200).json({
            message: 'deposit fetched successfully',
            deposits: data
        })
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Server error"
        });
    }

}
// ADMIN: Approve a deposit
// Requires the SQL function provided below.
export async function approveDeposit(req,res) {
    try {
        const id = req.params.id
        const { admin_note} = req.body

        const { data: before } = await supabase.from("deposits")
            .select("id,user_id,status,amount,cryptocurrency")
            .eq("id", id)
            .maybeSingle();

        const { data, error } = await supabase.rpc(
            'approve_deposit',
            {
                p_deposit_id: id,
                p_admin_note: admin_note?.trim() || null
            }
        )

        if (error) {
            return res.status(500).json({
                message: 'cannot approve deposit',
                error: error.message
            })
        }

        if (before?.status === "pending") {
            await createNotification({
                userId: before.user_id,
                title: "Deposit approved",
                message: `Your ${before.cryptocurrency} deposit for ${before.amount} was approved.`,
                type: "deposit",
            });
            const { data: requester } = await supabase.from("users")
                .select("name,email")
                .eq("id", before.user_id)
                .maybeSingle();
            await notifyAdminsByEmail(
                "Deposit approved and transaction processed",
                `A pending deposit was approved.\n\nName: ${requester?.name || "Unavailable"}\nEmail: ${requester?.email || "Unavailable"}\nAmount: ${before.amount} ${String(before.cryptocurrency).toUpperCase()}\nDeposit ID: ${before.id}`
            );
        }

        return res.status(200).json({
            message: 'deposit approved successfully',
            result: data
        })
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Server error"
        });
    }
}

export async function rejectDeposit(req, res) {
    try {
        const id = req.params.id
        const { admin_note } = req.body
        const { data, error } = await supabase.from('deposits')
            .update({
                status: 'rejected',
                admin_note: admin_note?.trim() || null,
                updated_at: new Date().toISOString()
            })
            .eq("id", id)
            .eq("status", "pending")
            .select()
            .maybeSingle();

        if (error) {
            return res.status(500).json({
                message: "Failed to reject deposit",
                error: error.message
            });
        }

        if (!data) {
            return res.status(404).json({
                message: "Pending deposit not found; it may already have been reviewed"
            });
        }

        await createNotification({
            userId: data.user_id,
            title: "Deposit rejected",
            message: `Your ${data.cryptocurrency} deposit request for ${data.amount} was rejected.`,
            type: "deposit",
        });

        return res.status(200).json({
            message: "Deposit rejected successfully",
            deposit: data
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Server error"
        });
    }
}
