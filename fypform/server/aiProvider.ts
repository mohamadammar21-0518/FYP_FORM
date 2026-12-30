/** Provider selection is explicit: academic records never silently change destination. */
export function aiProvider() {
  const provider = process.env.AI_PROVIDER?.trim() || "openai";
  if(provider === "groq") return {name:provider,url:"https://api.groq.com/openai/v1/responses",key:process.env.GROQ_API_KEY,model:process.env.GROQ_CHAT_MODEL || "openai/gpt-oss-20b"};
  if(provider === "openai") return {name:provider,url:"https://api.openai.com/v1/responses",key:process.env.OPENAI_API_KEY,model:process.env.OPENAI_STUDENT_CHAT_MODEL};
  return {name:provider,url:"",key:undefined,model:undefined};
}
export const aiAvailable = () => {const config=aiProvider(); return !!(config.key?.trim() && config.model?.trim());};
