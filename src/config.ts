process.loadEnvFile();

import { type MigrationConfig } from "drizzle-orm/migrator";

type APIConfig = {
	fileserverHits: number;
};

type DBConfig = {
	dbURL: string,
	migrationConfig: MigrationConfig
}

const migrationConfig: MigrationConfig = {
	migrationsFolder: "./db/migrations"
}

type Config = {
	api: APIConfig,
	db: DBConfig
}

export const config: Config = {
	api: {
		fileserverHits: 0
	},
	db: {
		dbURL: process.env.DB_URL!,
		migrationConfig,
	}
};
