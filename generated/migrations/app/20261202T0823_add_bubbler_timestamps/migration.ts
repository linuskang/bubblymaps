#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/b019aa959a27147509e036267018b69cf97d123f37aecdac9536ca8b71738f93/contract';
import startContract from '../../snapshots/b019aa959a27147509e036267018b69cf97d123f37aecdac9536ca8b71738f93/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/c3af400e69214640a9b504eab7c65568842b3a84a0bc472c0f7d9d009b117358/contract';
import endContract from '../../snapshots/c3af400e69214640a9b504eab7c65568842b3a84a0bc472c0f7d9d009b117358/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Bubbler',
        column: col('createdAt', 'timestamptz(3)', {
          notNull: true,
          default: fn(sql`now()`),
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Bubbler',
        column: col('updatedAt', 'timestamptz(3)', {
          notNull: true,
          default: fn(sql`now()`),
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
