import { db } from "../index.js";
import { chirps, type NewChirp } from "../schema.js";
import { eq } from "drizzle-orm";

export async function createChirp(chirp: NewChirp) {
	const [result] = await db
		.insert(chirps)
		.values(chirp)
		.onConflictDoNothing()
		.returning();
	return result;
}

export async function getChirps(authorId?: string) {
	let result = authorId
		? await db.select().from(chirps).where(eq(chirps.userId, authorId)).orderBy(chirps.createdAt)
		: await db.select().from(chirps).orderBy(chirps.createdAt);
	return result;
}

export async function getChirp(chirpId: string) {
	const [result] = await db.
		select()
		.from(chirps)
		.where(eq(chirps.id, chirpId));
	return result;
}

export async function deleteChirp(chirpId: string) {
	const [result] = await db
		.delete(chirps)
		.where(eq(chirps.id, chirpId))
		.returning();
	return result;
}
