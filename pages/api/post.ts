export default function handler(_req, res) {
  res.status(404).json({ error: "NOT_FOUND" });
}
