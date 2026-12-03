import { createTRPCReact } from "@trpc/react-query";
import type { AppRouter } from "../../../server/routers";
import type { inferRouterInputs } from "@trpc/server";

export type RouterInputs = inferRouterInputs<AppRouter>;

export const trpc = createTRPCReact<AppRouter>();
