import { db } from "../index.js";
import { type NewUser, users } from "../schema.js";
import { eq } from "drizzle-orm";
export async function createUser(user: NewUser) {
	const [result] = await db
		.insert(users)
		.values(user)
		.onConflictDoNothing()
		.returning({
			id: users.id,
			email: users.email,
			createdAt: users.createdAt,
			updatedAt: users.updatedAt,
			is_chirpy_red: users.is_chirpy_red
		});
	return result;
}

export async function deleteAllUsers() {
	const result = await db.delete(users);
	return result;
}

export async function getUserByEmail(email: string) {
	const [result] = await db
		.select()
		.from(users)
		.where(eq(users.email, email));
	return result;
}

export async function updateCredentials(userId: string, email: string, hashed_password: string) {
	const [result] = await db
		.update(users)
		.set({ email: email, hashed_password: hashed_password })
		.where(eq(users.id, userId))
		.returning({
			id: users.id,
			email: users.email,
			createdAt: users.createdAt,
			updatedAt: users.updatedAt,
			is_chirpy_red: users.is_chirpy_red
		})
	return result;
}

export async function upgradeUserToRed(userId: string) {
	const [result] = await db
		.update(users)
		.set({ is_chirpy_red: true })
		.where(eq(users.id, userId))
		.returning({
			id: users.id,
			email: users.email,
			createdAt: users.createdAt,
			updatedAt: users.updatedAt,
			is_chirpy_red: users.is_chirpy_red
		})
	return result;
}
