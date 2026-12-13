import { z } from "zod";
import { publicProcedure, createTRPCRouter } from "@/trpc/init";

export const bubblerRouter = createTRPCRouter({
  get: publicProcedure
    .input(
      z.object({
        id: z.int(),
      }),
    )
    .query((opts) => {
      return opts.ctx.db.orm.public.Bubbler.where({
        id: opts.input.id,
      }).first();
    }),

  list: publicProcedure
    .input(
      z.object({
        startLat: z.number(),
        startLng: z.number(),
        endLat: z.number(),
        endLng: z.number(),
      }),
    )
    .query(async (opts) => {
      const minLat = Math.min(opts.input.startLat, opts.input.endLat);
      const maxLat = Math.max(opts.input.startLat, opts.input.endLat);
      const minLng = Math.min(opts.input.startLng, opts.input.endLng);
      const maxLng = Math.max(opts.input.startLng, opts.input.endLng);

      return await opts.ctx.db.orm.public.Bubbler.select("id", "lat", "lng")
        .where({ approved: true })
        .where((b) => b.lat.gte(minLat))
        .where((b) => b.lat.lte(maxLat))
        .where((b) => b.lng.gte(minLng))
        .where((b) => b.lng.lte(maxLng))
        .all();
    }),
});

export type BubblerRouter = typeof bubblerRouter;
