/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 */
import { jwtAuth } from "@/services/auth";
import { client } from "@/services/client";
import { response } from "@/services/utils";

export default async function handler(req, res) {
  switch (req.method) {
    case "GET":
      return jwtAuth(getUser)(req, res);
    case "POST":
      return jwtAuth(deleUser)(req, res);
    default:
      return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}

const getUser = async (req, res) => {
  try {
    const { data, error } = await client
      .from("user")
      .select("id, name")
      .eq("id", req.user.id);

    if (error) throw error;
    response(res, data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const deleUser = async (req, res) => {
  try {
    const { data, error } = await client
      .from("user")
      .delete()
      .eq("id", req.user.id)
      .select("id, name");

    if (error) throw error;
    const safe = (Array.isArray(data) ? data : []).map((row) => ({
      id: row.id,
      name: row.name,
    }));
    response(res, safe, 200);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
