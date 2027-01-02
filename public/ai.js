// Shared identifiers keep a saved answer's provenance independent of the current preference.
export const providers={
 demo:'本地演示',codex:'Codex CLI',claude:'Claude Code',hermes:'Hermes Agent',
 openai:'OpenAI / 兼容 API',anthropic:'Anthropic API'
};
export const teachingSteps=['guide','respond','hint','reveal'];
export function isGuided(answer){
 return answer?.status==='ready'&&['guide','respond','hint'].includes(answer.teaching);
}
export function validModel(value){
 return typeof value==='string'&&(!value||/^[a-zA-Z0-9][a-zA-Z0-9._:/@+-]{0,127}$/.test(value));
}
export function answerHistory(answers,id){
 // Only earlier turns belong in a retry. Keep the nearest question at the end.
 return answers.slice(0,answers.findIndex(v=>v.id===id)).filter(v=>v.status==='ready')
  .slice(-8).map(v=>({q:v.q.slice(0,4000),a:(v.edited??v.original).slice(0,16000),teaching:v.teaching}));
}
