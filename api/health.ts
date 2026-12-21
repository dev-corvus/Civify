import {
  applyCors,
  type ServerlessRequest,
  type ServerlessResponse,
} from "./_lib/cvApi.js";

export default function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  if (applyCors(req, res)) return;
  if (req.method && req.method !== "GET") {
    res.setHeader("Allow", "GET,OPTIONS");
    res.status(405).json({ error: "Method not allowed." });
    return;
  }
  res.status(200).json({ ok: true });
}
