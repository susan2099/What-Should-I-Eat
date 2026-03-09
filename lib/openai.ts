import type { Craving } from "@/lib/types";

const CRAVING_SCHEMA = {
  name: "craving_schema",
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      temperature: { type: "string", enum: ["hot", "cold", "any"] },
      healthiness: { type: "string", enum: ["low", "medium", "high"] },
      heaviness: { type: "string", enum: ["light", "medium", "heavy"] },
      vibe: { type: "string", enum: ["comfort", "fresh", "crunchy", "spicy", "sweet", "savory", "any"] },
      cuisines: { type: "array", items: { type: "string" } },
      freeText: { type: "string" },
    },
    required: ["temperature", "healthiness", "heaviness", "vibe", "cuisines", "freeText"],
  },
};

export async function parseCravingStructured(text: string): Promise<Craving> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Missing OPENAI_API_KEY");

  const fallback: Craving = {
    temperature: "any",
    healthiness: "medium",
    heaviness: "medium",
    vibe: "any",
    cuisines: [],
    freeText: text,
  };
  if (!text.trim()) return fallback;

  const prompt = `Extract structured craving attributes from the user's text.
Return ONLY the JSON object matching the schema. Be conservative:
- If unsure, choose "any" or "medium".
- cuisines: include at most 3 cuisines if strongly implied, else [].
User text: "${text}"`;

  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      input: prompt,
      text: {
        format: {
          type: "json_schema",
          strict: true,
          json_schema: CRAVING_SCHEMA,
        },
      },
    }),
  });

  if (!res.ok) {
    return fallback;
  }

  const data = await res.json();

  const outputText =
    data?.output?.flatMap((o: any) => o?.content ?? [])?.find((c: any) => c?.type === "output_text")?.text ??
    data?.output_text ??
    null;

  if (!outputText) return fallback;

  try {
    return JSON.parse(outputText) as Craving;
  } catch {
    return fallback;
  }
}