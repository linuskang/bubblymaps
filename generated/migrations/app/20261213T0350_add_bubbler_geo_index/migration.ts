#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/2915503f02c1169d6379977d92ae0bb458f81919400e5996f2f5e66e45e270d4/contract';
import endContract from '../../snapshots/2915503f02c1169d6379977d92ae0bb458f81919400e5996f2f5e66e45e270d4/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/c3af400e69214640a9b504eab7c65568842b3a84a0bc472c0f7d9d009b117358/contract';
import startContract from '../../snapshots/c3af400e69214640a9b504eab7c65568842b3a84a0bc472c0f7d9d009b117358/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createIndex({
        schema: 'public',
        table: 'Bubbler',
        index: 'Bubbler_approved_lat_lng_idx_a2c4aed8',
        columns: ['approved', 'lat', 'lng'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
