const args = process.argv.slice(2);
const question = args.filter((arg) => !arg.startsWith("--")).join(" ").trim();
const userId = args.find((arg) => arg.startsWith("--user="))?.slice(7)
  ?? process.env.AEROVEST_USER_ID
  ?? "sandeep-1";
const baseUrl = args.find((arg) => arg.startsWith("--url="))?.slice(6)
  ?? process.env.AEROVEST_URL
  ?? "http://localhost:3000";

if (!question) {
  console.error('Usage: node scripts/print-relate-retrieval.mjs "What is my portfolio worth now?" [--user=sandeep-1] [--url=http://localhost:3000]');
  process.exit(2);
}

const response = await fetch(`${baseUrl}/api/advisor/ask`, {
  method: "POST",
  headers: { "content-type": "application/json", "x-user-id": userId },
  body: JSON.stringify({ user_id: userId, question: question }),
});

if (!response.ok) {
  console.error(`Retrieval request failed (${response.status}): ${await response.text()}`);
  process.exit(1);
}

const result = await response.json();
console.log(`Question: ${question}`);
console.log(`Relate plan: ${result.retrieval_intent ?? "unknown"}`);
console.log(`C++ engine: ${result.engine}`);
console.log(`Answer: ${result.answer}`);
console.log("\nFetched Relate context:");
try {
  console.log(JSON.stringify(JSON.parse(result.retrieval_context ?? "{}"), null, 2));
} catch {
  console.log(result.retrieval_context ?? "No context returned.");
}
