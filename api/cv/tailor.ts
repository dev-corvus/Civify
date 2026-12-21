import {
  applyCors,
  getRequestBody,
  tailorCvFromRequest,
  type ServerlessRequest,
  type ServerlessResponse,
} from "../_lib/cvApi.js";

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  if (applyCors(req, res)) return;
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST,OPTIONS");
    res.status(405).json({ error: "Method not allowed." });
    return;
  }
  const result = await tailorCvFromRequest(getRequestBody(req));
  res.status(result.status).json(result.body);
}
