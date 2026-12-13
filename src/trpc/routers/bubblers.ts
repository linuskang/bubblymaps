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
        showUnapproved: z.boolean().optional().default(false),
      }),
    )
    .query(async (opts) => {
      const minLat = Math.min(opts.input.startLat, opts.input.endLat);
      const maxLat = Math.max(opts.input.startLat, opts.input.endLat);
      const minLng = Math.min(opts.input.startLng, opts.input.endLng);
      const maxLng = Math.max(opts.input.startLng, opts.input.endLng);

      let query = opts.ctx.db.orm.public.Bubbler.select(
        "id",
        "lat",
        "lng",
        "approved",
      )
        .where((b) => b.lat.gte(minLat))
        .where((b) => b.lat.lte(maxLat))
        .where((b) => b.lng.gte(minLng))
        .where((b) => b.lng.lte(maxLng));

      if (!opts.input.showUnapproved) {
        query = query.where({ approved: true });
      }

      return await query.all();
    }),

  search: publicProcedure
    .input(
      z.object({
        query: z.string(),
        showUnapproved: z.boolean().optional().default(false),
      }),
    )
    .query(async (opts) => {
      let query = opts.ctx.db.orm.public.Bubbler.where((b) =>
        b.name.ilike(`%${opts.input.query}%`),
      );

      if (!opts.input.showUnapproved) {
        query = query.where({ approved: true });
      }

      return await query.limit(10).all();
    }),

  stats: publicProcedure.query(async (opts) => {
    const [byApproval, byContributor] = await Promise.all([
      opts.ctx.db.orm.public.Bubbler.groupBy("approved").aggregate((agg) => ({
        count: agg.count(),
      })),
      opts.ctx.db.orm.public.Bubbler.groupBy("addedBy").aggregate((agg) => ({
        count: agg.count(),
      })),
    ]);

    let approvedBubblers = 0;
    let unapprovedBubblers = 0;
    for (const row of byApproval) {
      if (row.approved) {
        approvedBubblers = row.count;
      } else {
        unapprovedBubblers = row.count;
      }
    }

    return {
      totalBubblers: approvedBubblers + unapprovedBubblers,
      approvedBubblers,
      unapprovedBubblers,
      contributors: byContributor.length,
    };
  }),
});

export type BubblerRouter = typeof bubblerRouter;
