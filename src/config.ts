process.loadEnvFile();

import { type MigrationConfig } from "drizzle-orm/migrator";

type APIConfig = {
	fileserverHits: number;
	port: number,
	platform: string,
	secret: string,
	polkaKey: string,
};

type DBConfig = {
	dbURL: string,
	migrationConfig: MigrationConfig
}

const migrationConfig: MigrationConfig = {
	migrationsFolder: "./src/db/migrations"
}

type Config = {
	api: APIConfig,
	db: DBConfig
}

export const config: Config = {
	api: {
		fileserverHits: 0,
		port: Number(process.env.PORT) || 8080,
		platform: process.env.PLATFORM || "prod",
		secret: process.env.JWT_SECRET || "secret",
		polkaKey: process.env.POLKA_KEY!
	},
	db: {
		dbURL: process.env.DB_URL!,
		migrationConfig,
	}
};


