import { Prisma } from "../generated/prisma/index.js";
import { prisma } from "../config/prisma.js";

export type DbClient = Prisma.TransactionClient | typeof prisma;

const isReplicaSetError = (error: unknown): boolean => {
    if (!error || typeof error !== "object") return false;
    const maybeErr = error as { code?: string; message?: string };
    if (maybeErr.code === "P2031") return true;
    const msg = maybeErr.message?.toLowerCase() ?? "";
    return msg.includes("replica set") || msg.includes("transactions are not supported");
};

/**
 * Executes work inside a Prisma interactive transaction when MongoDB supports it,
 * and falls back to executing directly against `prisma` on standalone MongoDB instances.
 */
export const runWithTransactionFallback = async <T>(
    work: (client: DbClient, usedTransaction: boolean) => Promise<T>
): Promise<T> => {
    try {
        return await prisma.$transaction(async (tx) => work(tx, true));
    } catch (error) {
        if (isReplicaSetError(error)) {
            return await work(prisma, false);
        }
        throw error;
    }
};
