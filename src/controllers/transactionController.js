import supabase from "../config/supabase.js";

// Get logged-in user's transactions
export async function getMyTransactions(req, res) {
    try {
        const { data, error } = await supabase.from('transactions')
            .select("*")
            .eq('user_id', req.user.userId)
            .order('created_at', { ascending: false })

        if (error) {
            return res.status(500).json({
                message: 'failed to fetch transactions',
                error: error.message
            })
        }

        return res.status(200).json({
            message: 'transactions fetched successfully',
            transaction: data
        })
    } catch (error) {
        console.error(error)
        return res.status(500).json({
            message: 'server error'
        })
    }
}

// Admin gets transactions for a specific user
export async function getUserTransactions(req, res) {
    try {
        const id = req.params.id

        const { data: user, error: userError } = await supabase.from('users')
            .select('id,name,email')
            .eq('id', id)
            .maybeSingle()


        if (userError) {
            return res.status(500).json({
                message: 'failed to find user',
                error: userError.message
            })
        }

        if(!user){
            return res.status(404).json({
                message:'user not found'
            })
        }

        const {data,error} = await supabase.from('transactions')
        .select("*")
        .eq('user_id',id)
        .order('created_at',{ascending:false})


        if(error){
            return res.status(500).json({
                message:'failed to fetch user transaction',
                error:error.message
            })
        }

        return res.status(200).json({
            message:'user transaction fetched successfully',
            user,
            transactions:data
        })
    } catch (error) {
        console.error(error)
        return res.status(500).json({
            message:'server error'
        })
    }
}