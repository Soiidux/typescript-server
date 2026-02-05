process.loadEnvFile();
import postgres from "postgres";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { drizzle } from "drizzle-orm/postgres-js";
import express, { type Request, type Response, type NextFunction } from "express";
import { config } from "./config.js";
import { createUser, deleteAllUsers, getUserByEmail, updateCredentials, upgradeUserToRed } from "./db/queries/users.js";
import { createChirp, getChirps, getChirp, deleteChirp } from "./db/queries/chirps.js";
import { addTokentoDB, lookupToken, revokeToken } from "./db/queries/refreshTokens.js";
import { hashPassword, checkPasswordHash, makeJWT, validateJWT, getBearerToken, makeRefreshToken, getAPIKey } from "./auth.js";

const migrationClient = postgres(config.db.dbURL, { max: 1 });
await migrate(drizzle(migrationClient), config.db.migrationConfig);

const app = express();
const PORT = config.api.port;

export class InputError extends Error {
	constructor(message: string) {
		super(message);
	}
}

export class AlreadyExists extends Error {
	constructor(message: string) {
		super(message);
	}
}

export class NotFound extends Error {
	constructor(message: string) {
		super(message);
	}
}

export class Unauthorized extends Error {
	constructor(message: string) {
		super(message);
	}
}
export class InvalidCredentials extends Error {
	constructor(message: string) {
		super(message);
	}
}

function middlewareLogResponses(req: Request, res: Response, next: NextFunction) {
	res.on("finish", () => {
		if (res.statusCode < 200 || res.statusCode > 299) {
			console.log(`[NON-OK] ${req.method} ${req.url} - Status: ${res.statusCode}`);
		}
	});
	next();
}

function middlewareError(err: Error, req: Request, res: Response, next: NextFunction) {
	console.log("Error: ", err.message);
	if (err instanceof InputError) {
		return res.status(400).json({
			error: err.message
		})
	}
	if (err instanceof AlreadyExists) {
		return res.status(409).json({
			error: err.message
		})
	}
	if (err instanceof NotFound) {
		return res.status(404).json({
			error: err.message
		});
	}
	if (err instanceof InvalidCredentials) {
		return res.status(401).json({
			error: err.message
		})
	}
	if (err instanceof Unauthorized) {
		return res.status(403).json({
			error: err.message
		})
	}
	return res.status(500).json({
		error: "Internal server error"
	})
}

function middlewareMetricsInc(req: Request, res: Response, next: NextFunction) {
	config.api.fileserverHits++;
	next();
}
function handlerReadiness(req: Request, res: Response) {
	res.set("Content-Type", "text/plain; charset=utf-8");
	res.send("OK");
};
function handlerMetrics(req: Request, res: Response) {
	res.set("Content-Type", "text/html; charset=utf-8");
	res.send(`<html>
		 <body>
			<h1>Welcome, Chirpy Admin</h1>
			<p>Chirpy has been visited ${config.api.fileserverHits} times!</p>
		</body>
		</html>`);
}
async function handlerReset(req: Request, res: Response) {
	if (config.api.platform !== "dev") {
		return res.status(403).json({ error: "Forbidden" });
	}
	config.api.fileserverHits = 0;
	await deleteAllUsers();
	res.set("Content-Type", "text/plain; charset=utf-8");
	res.send("Metrics reset");
	return;
}
async function handlerCreateChirp(req: Request, res: Response) {
	const input = req.body;
	if (!input.body || typeof input.body !== "string") {
		throw new InputError("Enter a valid chirp");
	}
	if (input.body.length > 140) {
		throw new InputError("Chirp is too long. Max length is 140");
	}
	const token = getBearerToken(req);
	const userID = validateJWT(token, config.api.secret);
	const word_array: string[] = input.body.split(" ");

	const isProfane = (word: string) => word === "kerfuffle" || word === "sharbert" || word === "fornax";
	for (let i = 0; i < word_array.length; i++) {
		const word = word_array[i]?.toLowerCase();
		if (isProfane(word!)) {
			word_array[i] = "****"
		}
	}
	input.body = word_array.join(" ");

	const chirp = await createChirp({
		body: input.body,
		userId: userID
	});
	if (!chirp) {
		throw new Error("Unable to create chirp");
	}
	const response = {
		id: chirp.id,
		createdAt: chirp.createdAt,
		updatedAt: chirp.updatedAt,
		body: chirp.body,
		userId: chirp.userId,
	}
	return res.status(201).json(response);

}

async function handlerGetChirps(req: Request, res: Response) {
	let authorId = "";
	let authorIdQuery = req.query.authorId;
	if (typeof authorIdQuery === "string") {
		authorId = authorIdQuery;
	}
	let sort = "asc";
	let sortQuery = req.query.sort;
	if (typeof sortQuery === "string") {
		sort = sortQuery;
	}
	const response = await getChirps(authorId);
	if (!response) {
		throw new NotFound("Chirps not found.");
	}
	response.sort((a, b) => {
		const timeA = new Date(a.createdAt).getTime();
		const timeB = new Date(b.createdAt).getTime();

		return sort === "desc" ? timeB - timeA : timeA - timeB;
	})
	return res.status(200).json(response);
}

async function handlerGetChirpById(req: Request, res: Response) {
	const chirpId = req.params.chirpId
	if (!chirpId || typeof chirpId !== "string") {
		throw new InputError("Please enter a chirpId");
	}
	const chirp = await getChirp(chirpId);
	if (!chirp) {
		throw new NotFound("Chirp with the given id not found.");
	}

	const response = {
		id: chirp.id,
		createdAt: chirp.createdAt,
		updatedAt: chirp.updatedAt,
		body: chirp.body,
		userId: chirp.userId,
	}
	return res.status(200).json(response);
}

async function handlerCreateUser(req: Request, res: Response) {
	const { email, password } = req.body;
	if (!email || typeof email !== "string" || !password || typeof password !== "string") {
		throw new InputError("Invalid Email or Password");
	}
	const hashed_password: string = await hashPassword(password);
	const user = await createUser({ email, hashed_password });

	if (!user) {
		throw new AlreadyExists(`User with the email ${email} already exists`);
	}

	return res.status(201).json({
		id: user.id,
		email: user.email,
		createdAt: user.createdAt,
		updatedAt: user.updatedAt,
		isChirpyRed: user.is_chirpy_red
	});
}

async function handlerLogin(req: Request, res: Response) {
	const { email, password } = req.body;
	if (!email || typeof email !== "string" || !password || typeof password !== "string") {
		throw new InputError("Invalid Email or Password");
	}
	const user = await getUserByEmail(email);
	if (!user) {
		throw new InvalidCredentials("Invalid Email or Password");
	}
	const valid = await checkPasswordHash(password, user.hashed_password);
	if (!valid) {
		throw new InvalidCredentials("Invalid Email or Password");
	}
	const expires = 3600;
	const accessToken = makeJWT(user.id, expires, config.api.secret);
	const refreshToken = makeRefreshToken();
	const dbReturn = await addTokentoDB({
		token: refreshToken,
		user_id: user.id,
	})
	if (!dbReturn) {
		throw new Error("Token not created due to some error");
	}
	return res.status(200).json({
		id: user.id,
		email: user.email,
		createdAt: user.createdAt,
		updatedAt: user.updatedAt,
		isChirpyRed: user.is_chirpy_red,
		token: accessToken,
		refreshToken,
	});
}

async function handlerRefreshToken(req: Request, res: Response) {
	const token = getBearerToken(req);
	const tokenRecord = await lookupToken(token);
	if (!tokenRecord || tokenRecord.revoked_at || tokenRecord.expires_at < new Date()) {
		throw new InvalidCredentials("Invalid token");
	}
	const expires = 3600;
	const newAccessToken = makeJWT(tokenRecord.user_id.toString(), expires, config.api.secret);
	if (!newAccessToken) {
		throw new Error("Error in making a new token");
	}
	return res.status(200).json({
		token: newAccessToken,
	});
}

async function handlerRevokeToken(req: Request, res: Response) {
	const token = getBearerToken(req);
	const tokenRecord = await lookupToken(token);
	if (!tokenRecord || tokenRecord.revoked_at) {
		throw new InvalidCredentials("Invalid token");
	}
	const revokeRecord = await revokeToken(token);
	if (!revokeRecord) {
		throw new InvalidCredentials("Record not found for the given token")
	}
	return res.status(204).send();
}

async function handlerUpdateCredentials(req: Request, res: Response) {
	const { email, password } = req.body;
	if (!email || !password || typeof email !== "string" || typeof password !== "string") {
		throw new InputError("Either email or password invalid");
	}
	const token = getBearerToken(req);
	let userID: string;
	try {
		userID = validateJWT(token, config.api.secret)
	} catch {
		throw new InvalidCredentials("Invalid token");
	}
	const hashed_password = await hashPassword(password);
	const updatedRecord = await updateCredentials(userID, email, hashed_password);
	if (!updatedRecord) {
		throw new Error("Error in updating the record");
	}
	const response = {
		id: updatedRecord.id,
		email: updatedRecord.email,
		createdAt: updatedRecord.createdAt,
		updatedAt: updatedRecord.updatedAt,
		isChirpyRed: updatedRecord.is_chirpy_red
	}
	return res.status(200).json(response);
}

async function handlerDeleteChirp(req: Request, res: Response) {
	const chirpId = req.params.chirpId;
	if (!chirpId) {
		throw new InputError("No chirpId in params");
	}
	const token = getBearerToken(req);
	let userId: string;
	try {
		userId = validateJWT(token, config.api.secret);
	} catch {
		throw new InvalidCredentials("Invalid token");
	}
	const chirp = await getChirp(chirpId as string);
	if (!chirp) {
		throw new NotFound("Chirp not found");
	}
	if (chirp.userId.toString() !== userId) {
		throw new Unauthorized("Not authorized to delete the chirp");
	}
	const deleteRecord = await deleteChirp(chirpId as string);
	if (!deleteRecord) {
		throw new Error("Error in deleting the chirp")
	}
	return res.status(204).json(deleteRecord);
}

type PolkaWebhookRequest = {
	event: string,
	data: {
		userId: string
	}
};
async function handlerUpgradeUser(req: Request, res: Response) {
	const ApiKey = getAPIKey(req);
	if (config.api.polkaKey !== ApiKey) {
		throw new InvalidCredentials("Invalid api key");
	}
	const polkaRequest: PolkaWebhookRequest = req.body;
	if (polkaRequest.event !== "user.upgraded") {
		return res.status(204).send();
	}
	const dbRecord = await upgradeUserToRed(polkaRequest.data.userId);
	if (!dbRecord) {
		throw new NotFound("User not found")
	}
	return res.status(204).send();
}

app.use(express.json());
app.use(middlewareLogResponses);
app.use("/app", middlewareMetricsInc);
app.use("/app", express.static("./src/app"));
app.post("/admin/reset", handlerReset);
app.get("/admin/metrics", handlerMetrics);
app.get("/api/healthz", handlerReadiness);
app.post("/api/chirps", handlerCreateChirp);
app.get("/api/chirps", handlerGetChirps);
app.get("/api/chirps/:chirpId", handlerGetChirpById);
app.delete("/api/chirps/:chirpId", handlerDeleteChirp);
app.post("/api/users", handlerCreateUser);
app.put("/api/users", handlerUpdateCredentials);
app.post("/api/login", handlerLogin);
app.post("/api/refresh", handlerRefreshToken);
app.post("/api/revoke", handlerRevokeToken);
app.post("/api/polka/webhooks", handlerUpgradeUser);
app.use(middlewareError);
app.listen(PORT, () => {
	console.log(`Server is running at http://localhost:${PORT}`);
});
