import { initTRPC } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      message: error.code === "INTERNAL_SERVER_ERROR" ? "Unable to complete this request. Please try again." : shape.message,
      data: { ...shape.data, stack: process.env.NODE_ENV === "development" ? shape.data.stack : undefined },
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;
