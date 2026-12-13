import { z } from "zod";
import { publicProcedure, createTRPCRouter } from "@/trpc/init";

export const helloRouter = createTRPCRouter({
  world: publicProcedure
    .input(
      z.object({
        text: z.string(),
      }),
    )
    .query((opts) => {
      // (input, ctx)
      return {
        hi: `Hello ${opts.input.text}.`,
      };
    }),
});

export type HelloRouter = typeof helloRouter;
