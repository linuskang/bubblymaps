import { createTRPCRouter } from "@/trpc/init";

// Routers
import { bubblerRouter } from "@/trpc/routers/bubblers";

export const appRouter = createTRPCRouter({
  bubbler: bubblerRouter,
});

export type AppRouter = typeof appRouter;
