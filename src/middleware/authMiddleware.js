import jwt from "jsonwebtoken"
import supabase from "../config/supabase.js"

export async function protect(req,res,next){
    try {
        const authHeader = req.headers.authorization

        if(!authHeader){
            return res.status(401).json({message:'no authorization token provided'})
        }

        const match = authHeader.trim().match(/^Bearer\s+(\S+)$/i)
        const token = match?.[1]

        if(!token){
            return res.status(401).json({message:"invalid authorization format"})
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        )

        //find the user in the database
        const{data:user,error}= await supabase.from('users')
        .select('id,role,is_active')
        .eq('id',decoded.userId)
        .maybeSingle()

        if(error){
            return res.status(500).json({
                message:'could not verify user'
            })
        }

        if(!user){
            return res.status(401).json({
                message:'user no longer exists'
            })
        }

        //check if the account is suspended
        if(!user.is_active){
            return res.status(403).json({
                message:'your account has been suspended'
            })
        }

        //create a fresh user object for the request
        req.user={
            userId:user.id,
            role:user.role
        }

        next()
    } catch (error) {
      return  res.status(401).json({
        message:"invalid or token expired"
      })
    }
}