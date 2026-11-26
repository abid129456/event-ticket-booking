
import { Request, Response } from "express";
import { prisma } from "../config/prisma.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken"
import { ENV } from "../config/env.js";
import { AuthRequest } from "../middleware/auth.middleware.js";


export const register = async(req:Request, res:Response)=>{
    try {
        
        const {firstName, lastName, email, password, phone, designation } = req.body;

        if(!firstName || !lastName || !email || !password || !phone){
            return res.status(400).json({
                success: false,
                message: "firstName, lastName, email, phone number must be required"
            })
        }


        const exist = await prisma.user.findFirst({
            where:{
                OR:[{email: email}, {phone: phone}]
            }
        })

        if(exist){
            return res.status(400).json({
                success: false,
                message: "Eamail allready registered"
            })
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await prisma.user.create({
            data: {
                firstName: firstName,
                lastName: lastName,
                email: email,
                phone: phone,
                password: hashedPassword,
                designation: designation
            }
        })

        const {password:  _hidden, ...restUserDetails} = user;

        return res.status(201).json({
            success: true,
            message: "Your account created successfully",
            data: restUserDetails
        })


    } catch (error) {
       
        return res.status(500).json({
            success: false,
            message:"Internal server error"
        })
    }
}


// login page 

export const login = async (req: Request, res: Response)=>{
    try {
        const {email, password}= req.body;

        if(!email || !password){
            return res.status(400).json({
                success: false,
                message: "Email and password must be required"
            });
        }

        const exits = await prisma.user.findUnique({
            where: {
                email: email
            }
        })

        if(!exits){
            return res.status(404).json({
                success: false,
                message: "Invalid email or password"
            });
        }
        
        const passworeMatch = await bcrypt.compare(password, exits.password);

        if(!passworeMatch){
            return res.status(400).json({
                success: false,
                message: "Password mismatched"
            })
        }

        const isActive = exits.status;

        if(!isActive){
            return res.status(400).json({
                success: false,
                message: "Your not active!"
            })
        }

        const token = jwt.sign({
            userId:exits.id, 
            role:exits.role, 
            email:exits.email
        },
        ENV.JWT_SECRET,
        {
            expiresIn: ENV.JWT_EXPIRES as jwt.SignOptions["expiresIn"],
            
        }

    )

        const {password:  _hidden, ...restUserDetails}=exits;

        return res.status(200).json({
            success: true,
            message: "Login successfully",
            // data: restUserDetails,
            // token
            data:{
                restUserDetails,
                token
            }
        })
        
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}



export const me = async (req: AuthRequest, res: Response)=>{
    try {
        const {user}= req;

        if(!user?.id){
            return res.status(400).json({
                success: false,
                message: "UserId not found"
            })
        }

        const UserData = await prisma.user.findUnique({
            where: {
                id: user.id,
            }
        })

        if(!UserData){
            return res.status(400).json({
                success: false,
                message: "User data not found"
            })
        }

        const {password: _hidden, ...rest} = UserData;

        return res.status(200).json({
            success: true,
            message: "User data successfully",
            data: {...rest}
        })


        
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        })

    }
}



export const putMe = async (req: AuthRequest, res: Response) => {
    try {
        const { user } = req;

        if (!user?.id) {
            return res.status(401).json({
                success: false,
                message: "User not found"
            });
        }

        const { firstName, lastName,email,password, phone, designation } = req.body;

        const updatedUser = await prisma.user.update({
            where: {
                id: user.id
            },
            data: {
                firstName,
                lastName,
                phone,
                email,
                password,
                designation
            }
        });

        const { password: _hidden, ...rest } = updatedUser;

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            data: rest
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};
