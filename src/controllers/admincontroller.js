import supabase from "../config/supabase.js";
import { createNotification } from "../utilis/notifications.js";

export async function getAllusers(req,res){
    try {
       const{data,error} = await supabase.from("users").select(
        `id,name,email,phone,country,role,is_verified,is_active,referral_code,created_at`
       ).order("created_at",{ascending:false})

       if(error){
        return res.status(500).json({
            message:'failed to fetch users',
            error:error.message
        })
       }

       return res.status(200).json({
        message:'users fetched successfully',
        users:data
       })
    } catch (error) {
        return res.status(500).json({
            message:'server error'
        })
    }
}

export async function getUserById(req,res) {
    try {
        const id = req.params.id

        const{data:user,error:userError} = await supabase.from('users')
        .select('id, name, email,phone,country,role,is_verified,is_active,referral_code,created_at')
        .eq("id",id).single()


        if(userError || !user){
            return res.status(404).json({message:'user not found'})
        }


        const {data:wallet,error:walletError} = await supabase.from('wallets')
        .select('id,deposited,profit,bonus,ref_bonus,balance,total_package,active_package,created_at,updated_at')
        .eq('user_id',id)
        .single()

        if(walletError || !wallet){
            return res.status(404).json({
                message:'user wallet not found'
            })
        }

        return res.status(200).json({message:'user fetched successfully',user,wallet})
    } catch (error) {
        return res.status(500).json({message:'internal server error'})
    }
}

export const updateUserWallet = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            deposited,
            profit,
            bonus,
            ref_bonus,
            balance,
            total_package,
            active_package,
            reason
        } = req.body;

        // Check that the user exists
        const { data: user, error: userError } = await supabase
            .from("users")
            .select("id, name, email")
            .eq("id", id)
            .single();

        if (userError || !user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        // Get current wallet
        const { data: currentWallet, error: walletError } = await supabase
            .from("wallets")
            .select("*")
            .eq("user_id", id)
            .single();

        if (walletError || !currentWallet) {
            return res.status(404).json({
                message: "User wallet not found"
            });
        }

        // Fields that admin is allowed to update
        const allowedFields = {
            deposited,
            profit,
            bonus,
            ref_bonus,
            balance,
            total_package,
            active_package
        };

        const updates = {};

        for (const [field, value] of Object.entries(allowedFields)) {
            if (value !== undefined) {
                if (typeof value !== "number" || value < 0) {
                    return res.status(400).json({
                        message: `${field} must be a valid positive number`
                    });
                }

                updates[field] = value;
            }
        }

        // Nothing to update
        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No wallet fields were provided"
            });
        }

        // Update wallet
        const { data: updatedWallet, error: updateError } = await supabase
            .from("wallets")
            .update({
                ...updates,
                updated_at: new Date().toISOString()
            })
            .eq("user_id", id)
            .select()
            .single();

        if (updateError) {
            return res.status(500).json({
                message: "Failed to update wallet",
                error: updateError.message
            });
        }

        // Create audit records
        const adjustments = [];

        for (const [field, newValue] of Object.entries(updates)) {
            const oldValue = currentWallet[field];

            // Only record actual changes
            if (Number(oldValue) !== Number(newValue)) {
                adjustments.push({
                    admin_id: req.user.userId,
                    user_id: id,
                    field_changed: field,
                    old_value: oldValue,
                    new_value: newValue,
                    reason: reason || null
                });
            }
        }

        // Save audit records
        if (adjustments.length > 0) {
            const { error: adjustmentError } = await supabase
                .from("admin_adjustments")
                .insert(adjustments);

            if (adjustmentError) {
                console.error(
                    "Audit record error:",
                    adjustmentError
                );
            }
        }

        for (const field of ["bonus", "profit", "ref_bonus"]) {
            if (updates[field] !== undefined && Number(updates[field]) > Number(currentWallet[field] ?? 0)) {
                const labels = { bonus: "Bonus", profit: "Profit", ref_bonus: "Referral bonus" };
                await createNotification({
                    userId: id,
                    title: `${labels[field]} credited`,
                    message: `A ${labels[field].toLowerCase()} credit was applied to your wallet.`,
                    type: field === "ref_bonus" ? "referral" : "bonus",
                });
            }
        }

        res.status(200).json({
            message: "Wallet updated successfully",

            user: {
                id: user.id,
                name: user.name,
                email: user.email
            },

            wallet: updatedWallet,

            reason: reason || null
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Server error"
        });
    }
};

export async function updateUserStatus(req,res) {
    try {
        const id = req.params.id
        const {is_active} = req.body

        //make sure is active is either true or false
        if(typeof is_active !== "boolean"){
            return res.status(400).json({message:'is_active must  be true or false'})
        }

        //check that the user exists
        const {data:user,error:userError} = await supabase.from('users')
        .select('id,name,email,role,is_active')
        .eq('id',id)
        .single()

        if(userError || !user){
            return res.status(404).json({
                message:'user not found'
            })
        }

        //dont allow admin to suspend admin
        if(user.role === 'admin'){
            return res.status(403).json({
                message:'admin account cannot be suspended here'
            })
        }

        const statusChanged = user.is_active !== is_active;

        //update status
        const {data:updateUser,error:updateError}= await supabase
        .from('users').update({is_active}).eq('id',id)
        .select('id ,name,email,role,is_active')
        .single()

        if(updateError){
            return res.status(500).json({
                message:'failed to update user status',
                error:updateError.message
            })
        }

        if (statusChanged) {
            await createNotification({
                userId: id,
                title: is_active ? "Account restored" : "Account suspended",
                message: is_active
                    ? "Your account has been restored. You can sign in again."
                    : "Your account has been suspended. Contact support if you need help.",
                type: "account",
            });
        }

        return res.status(200).json({
            message:is_active?'user activated successfully':'user suspended successfully',user:updateUser
        })

    } catch (error) {
        console.log(error)
        return res.status(500).json({message:'internal server error'})
    }
}

export async function deleteUser(req,res){
    try {
        const id = req.params.id

        //find the user first
        const{data:user,error:userError} = await supabase.from('users')
        .select('id,name,email,role')
        .eq('id',id)
        .maybeSingle()

        if(userError){
            return res.status(500).json({
                message:'failed to find user',
                error:userError.message
            })
        }

        if(!user){
            return res.status(404).json({
                message:'user not found'
            })
        }

        //do not allow an admin to delete another admin
        if(user.role === 'admin'){
            return res.status(403).json({
                message:'admin accounts cannot be deleted'
            })
        }

        //remove referral realtionship pointing to the user
        const{error:referralError} = await supabase.from('users')
        .update({
            referred_by:null
        })
        .eq('referred_by',id)

        if(referralError){
            return res.status(500).json({
                message:'failed to clear referral relationship',
                error:referralError.message
            })
        }

        //delete the user
        const{error:deleteError}=await supabase.from('users')
        .delete().eq('id',id)

        if(deleteError){
            return res.status(500).json({
                message:'failed to delete user',
                error:deleteError.message
            })
        }

        return res.status(200).json({
            message:'user deleted successfully',
            user:{
                id:user.id,
                name:user.name,
                email:user.email
            }
        })
    } catch (error) {
        console.error(error)
        return res.status(500).json({
            message:'server error'
        })
    }
} 
