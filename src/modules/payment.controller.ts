import { Response } from "express";
import { prisma } from "../config/prisma.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
// import { AuthRequest } from "../middlewares/auth.middleware.js";

// 1. Create Payment

export const createPayment = async (req: Request, res: Response) => {
    try {
        const { price, userId, eventId, bookingId, couponId } = req.body;

        const payment = await prisma.payment.create({
            data: {
                price: Number(price),
                userId,
                eventId,
                bookingId,
                couponId: couponId || null
            }
        });

        res.status(201).json({
            success: true,
            message: "Payment created successfully",
            data: payment
        });

    } catch (error) {
        console.error("Payment Error:", error);

        res.status(500).json({
            success: false,
            message: "Payment creation failed"
        });
    }
};


// 2. Get All My Payments
export const getMyPayments = async (req: AuthRequest, res: Response) => {
     try {
        const userId = req.user?.id;
        
        
        const payments = await prisma.payment.findMany({
            where:{
                userId: userId
            },
            include: {
                
                event: true,
                booking: true,
                coupon: true
            }
        });

        res.status(200).json({
            success: true,
            message: "Payments fetched successfully",
            data: payments
        });

    } catch (error) {
        console.error("Get Payments Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to get payments"
        });
    }
};


// 3. Get Payment By ID
export const getPaymentById = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;

        const payment = await prisma.payment.findUnique({
            where: { id },
            include: {
                user: true,
                event: true,
                booking: true,
                coupon: true
            }
        });

        if (!payment) {
            return res.status(404).json({
                success: false,
                message: "Payment not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Payment fetched successfully",
            data: payment
        });

    } catch (error) {
        console.error("Get Payment Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to get payment"
        });
    }
};


// 4. Update Payment Status (Admin Only)
// export const updatePaymentStatus = async (req: AuthRequest, res: Response) => {
//     try {
//         const { id } = req.params;
//         const { status } = req.body;

//         if (req.user?.role !== "admin") {
//             return res.status(403).json({
//                 success: false,
//                 message: "Only admin can update payment status"
//             });
//         }

//         if (!["paid", "rejected"].includes(status)) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Invalid payment status"
//             });
//         }

//         const payment = await prisma.payment.findUnique({
//             where: { id }
//         });

//         if (!payment) {
//             return res.status(404).json({
//                 success: false,
//                 message: "Payment not found"
//             });
//         }

//         const updatedPayment = await prisma.payment.update({
//             where: { id },
//             data: { status }
//         });

//         res.status(200).json({
//             success: true,
//             message: "Payment status updated successfully",
//             data: updatedPayment
//         });

//     } catch (error) {
//         res.status(500).json({
//             success: false,
//             message: "Payment update failed"
//         });
//     }
// };


export const updatePaymentStatus = async (
    req: AuthRequest,
    res: Response
) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        // Check Admin Role
        if (req.user?.role !== "admin") {
            return res.status(403).json({
                success: false,
                message: "Only admin can update payment status"
            });
        }

        // Validate Status
        if (!["paid", "rejected"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be paid or rejected"
            });
        }

        // Check Payment
        const payment = await prisma.payment.findUnique({
            where: { id }
        });

        if (!payment) {
            return res.status(404).json({
                success: false,
                message: "Payment not found"
            });
        }

        // Update Payment
        const updatedPayment = await prisma.payment.update({
            where: { id },
            data: { status }
        });

        return res.status(200).json({
            success: true,
            message: "Payment status updated successfully",
            data: updatedPayment
        });

    } catch (error) {
        console.log("Update Payment Error:", error);

        return res.status(500).json({
            success: false,
            message: "Payment status update failed"
        });
    }
};
