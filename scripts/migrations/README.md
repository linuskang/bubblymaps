# Migration scripts for V1 data

This directory contains the scripts that were used to migrate Bubbly Maps' V1 database with 155,774 bubblers over to V2, in this repository. Breaking changes have since been made which is why this exists.

Scripts included:
- ``transform.py`` - Migrates v1 data from ``/data/input.json`` into the v2 schema format
- ``push.py`` - Validates and pushes ``/data/output.json`` to a database
- ``count.py`` - Counts the amount of water bubblers in the dataset

So far, the new schema for water bubblers is as follows:

```
model Bubbler {
  id Int @id @default(autoincrement())

  name String

  createdAt DateTime @default(now()) @onCreate(now())
  updatedAt DateTime @default(now()) @onCreate(now()) @onUpdate(now())

  lat Float
  lng Float

  addedBy String

  image String?
  description String?
  maintainer String?
  region String?
  amenities String[]

  approved Boolean @default(false)
}
```

This may be changed in the future.

Install the Python dependencies with ``py -3 -m pip install -r migrations/requirements.txt``.
Run ``py -3 migrations/push.py`` to validate the transformed output. Pass
``--apply`` to insert it into the configured database. The push runs in a
single transaction and fails rather than overwriting rows with conflicting IDs.