export async function getAIRecommendation(userPrompt, products) {
  const API_KEY = process.env.GEMINI_API_KEY;
  const URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${API_KEY}`;

  // Gemini ke liye input limit
  const limitedProducts = products.slice(0, 10);

  const geminiPrompt = `
You are a JSON API.

Rules:
- Return ONLY valid JSON
- No explanation
- No markdown
- No code blocks

User request:
"${userPrompt}"

Products:
${JSON.stringify(limitedProducts)}

Return format:
{
  "products": []
}
`;

  const response = await fetch(URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: geminiPrompt }] }],
    }),
  });

  const data = await response.json();

  // 🔴 Gemini API error (quota, billing, etc.)
  if (data.error) {
    throw new Error(data.error.message);
  }

  const aiText =
    data?.candidates?.[0]?.content?.parts?.find(p => p.text)?.text || "";

  if (!aiText) {
    throw new Error("AI returned empty response");
  }

  const cleanedText = aiText.replace(/```json|```/g, "").trim();

  if (!cleanedText.startsWith("{")) {
    throw new Error("AI did not return JSON");
  }

  const parsed = JSON.parse(cleanedText);

  return {
    success: true,
    products: parsed.products || [],
  };
}
