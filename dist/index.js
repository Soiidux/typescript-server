import express, {} from "express";
import { config } from "./config.js";
const app = express();
const PORT = 8080;
class InputError extends Error {
    constructor(message) {
        super(message);
    }
}
function middlewareLogResponses(req, res, next) {
    res.on("finish", () => {
        if (res.statusCode < 200 || res.statusCode > 299) {
            console.log(`[NON-OK] ${req.method} ${req.url} - Status: ${res.statusCode}`);
        }
    });
    next();
}
function middlewareError(err, req, res, next) {
    console.log("Error: ", err.message);
    if (err instanceof InputError) {
        return res.status(400).json({
            error: err.message
        });
    }
    return res.status(500).json({
        error: "Something went wrong on our end"
    });
}
function middlewareMetricsInc(req, res, next) {
    config.fileserverHits++;
    next();
}
function handlerReadiness(req, res) {
    res.set("Content-Type", "text/plain; charset=utf-8");
    res.send("OK");
}
;
function handlerMetrics(req, res) {
    res.set("Content-Type", "text/html; charset=utf-8");
    res.send(`<html>
		 <body>
			<h1>Welcome, Chirpy Admin</h1>
			<p>Chirpy has been visited ${config.fileserverHits} times!</p>
		</body>
		</html>`);
}
function handlerMetricReset(req, res) {
    config.fileserverHits = 0;
    res.set("Content-Type", "text/plain; charset=utf-8");
    res.send("Metrics reset");
}
function handlerValidateChirp(req, res) {
    let chirp = req.body;
    if (!chirp || typeof chirp.body !== "string") {
        return res.status(400).json({
            error: "Something went wrong",
        });
    }
    if (chirp.body.length > 140) {
        throw new InputError("Chirp is too long. Max length is 140");
    }
    const word_array = chirp.body.split(" ");
    const isProfane = (word) => word === "kerfuffle" || word === "sharbert" || word === "fornax";
    for (let i = 0; i < word_array.length; i++) {
        const word = word_array[i]?.toLowerCase();
        if (isProfane(word)) {
            word_array[i] = "****";
        }
    }
    return res.status(200).json({
        "cleanedBody": word_array.join(" ")
    });
}
app.use(express.json());
app.use(middlewareLogResponses);
app.use("/app", middlewareMetricsInc);
app.use("/app", express.static("./src/app"));
app.post("/admin/reset", handlerMetricReset);
app.get("/admin/metrics", handlerMetrics);
app.get("/api/healthz", handlerReadiness);
app.post("/api/validate_chirp", handlerValidateChirp);
app.use(middlewareError);
app.listen(PORT, () => {
    console.log(`Server is running at https://localhost:${PORT}`);
});
//# sourceMappingURL=index.js.map