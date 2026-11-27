import { beforeEach } from 'vitest';
import { resetDatabase } from '../helpers/db.ts';

// Every test starts with an empty database.
beforeEach(() => resetDatabase());
