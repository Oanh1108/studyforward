import { config } from 'dotenv';
import { join } from 'path';
import { DataSource } from 'typeorm';
import { connectionFromEnv } from './connection.js';
import { ENTITIES } from './entities.js';

config();

/**
 * What the migration commands (npm run migration:*) connect with. They read the compiled files, so build first;
 * the npm scripts do that.
 */
export default new DataSource({
  type: 'postgres',
  ...connectionFromEnv(),
  entities: ENTITIES,
  migrations: [join(process.cwd(), 'dist/migrations/*.js')],
});
