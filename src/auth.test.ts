import { describe, it, expect, beforeAll } from "vitest";
import { makeJWT, validateJWT, hashPassword, checkPasswordHash, getBearerToken } from "./auth.js";


describe("Password Hashing", () => {
	const password1 = "correctPassword123!";
	const password2 = "anotherPassword456!";
	let hash1: string;
	let hash2: string;

	beforeAll(async () => {
		hash1 = await hashPassword(password1);
		hash2 = await hashPassword(password2);
	});

	it("should return true for the correct password", async () => {
		const result = await checkPasswordHash(password1, hash1);
		expect(result).toBe(true);
	});
});


describe("JWT Authentication", () => {
	const userID1 = "user123";
	const userID2 = "user456";

	const secret = "superSecretKey";

	it("should create a valid JWT and return correct userID", () => {
		const token = makeJWT(userID1, 60, secret); // valid for 60 seconds

		const decodedUserID = validateJWT(token, secret);

		expect(decodedUserID).toBe(userID1);
	});

	it("should return different tokens for different users", () => {
		const token1 = makeJWT(userID1, 60, secret);
		const token2 = makeJWT(userID2, 60, secret);

		expect(token1).not.toBe(token2);
	});

	it("should throw an error for an invalid token", () => {
		const fakeToken = "this.is.not.a.jwt";

		expect(() => {
			validateJWT(fakeToken, secret);
		}).toThrow("Invalid token");
	});

	it("should throw an error if token is signed with wrong secret", () => {
		const token = makeJWT(userID1, 60, secret);

		expect(() => {
			validateJWT(token, "wrongSecret");
		}).toThrow("Invalid token");
	});

	it("should throw an error for an expired token", async () => {
		const token = makeJWT(userID1, 1, secret); // expires in 1 second

		// wait 2 seconds so it expires
		await new Promise((resolve) => setTimeout(resolve, 2000));

		expect(() => {
			validateJWT(token, secret);
		}).toThrow("Expired token");
	});
});


describe("getBearerToken", () => {
	it("should extract token correctly", () => {
		const req: any = {
			get: (key: string) => "Bearer myToken123",
		};

		expect(getBearerToken(req)).toBe("myToken123");
	});

	it("should throw if header is missing", () => {
		const req: any = {
			get: () => undefined,
		};

		expect(() => getBearerToken(req)).toThrow("No Authorization header");
	});

	it("should throw if header is malformed", () => {
		const req: any = {
			get: () => "Token abc123",
		};

		expect(() => getBearerToken(req)).toThrow("Invalid Authorization format");
	});
});

