import argon2 from "argon2";
import { type Request } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import crypto from "crypto";
import { InvalidCredentials } from "./index.js";
type Payload = Pick<JwtPayload, "iss" | "sub" | "iat" | "exp">;
export async function hashPassword(password: string): Promise<string> {
	try {
		const hash = await argon2.hash(password);
		return hash;
	} catch (err) {
		throw new Error(`Error in caching....\n${err}`);
	}
}

export async function checkPasswordHash(password: string, hash: string): Promise<boolean> {
	try {
		if (await argon2.verify(hash, password)) {
			return true;
		}
		else {
			return false;
		}
	} catch (err) {
		throw new Error(`Error while verifying the password\n${err}`);
	}

}

export function makeJWT(userID: string, expiresIn: number, secret: string): string {
	const iat = Math.floor(Date.now() / 1000);
	const payload: Payload = {
		iss: "chirpy",
		sub: userID,
		iat: iat,
		exp: iat + expiresIn,
	};
	const token = jwt.sign(payload, secret);
	return token;
}

export function validateJWT(tokenString: string, secret: string) {
	try {
		const decoded = jwt.verify(tokenString, secret);
		return decoded.sub as string;
	} catch (err) {
		throw new InvalidCredentials("Invalid access token")
	}
}

export function getBearerToken(req: Request): string {
	const authHeader = req.get("Authorization");
	if (!authHeader) {
		throw new InvalidCredentials("No Authorization header");
	}
	if (!authHeader.startsWith("Bearer ")) {
		throw new InvalidCredentials("Invalid Authorization format");
	}

	const token = authHeader.slice(7).trim();
	return token;
}

export function makeRefreshToken(): string {
	const token = crypto.randomBytes(256).toString('hex');
	return token;
}

export function getAPIKey(req: Request): string {
	const apiHeader = req.get("Authorization");
	if (!apiHeader) {
		throw new InvalidCredentials("No authorization header");
	}
	if (!apiHeader.startsWith("ApiKey")) {
		throw new InvalidCredentials("Invalid Authorization format");
	}

	const ApiKey = apiHeader.slice(7).trim();
	return ApiKey;
}
