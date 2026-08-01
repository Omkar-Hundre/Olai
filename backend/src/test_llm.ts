import axios from 'axios';

async function test() {
  const LLM_API_URL = 'http://localhost:6547/v1/chat/completions';
  const prompt = `
SYSTEM INSTRUCTIONS:
You are an expert OLAI Automation Architect. Analyze the user's automation request and identify missing configurations or ambiguities.
OLAI NODE REGISTRY (Available Tools):
{}
USER REQUEST:
"Test prompt"
TASK:
Identify which nodes from the registry are needed and what configuration values are missing.
Generate 3-5 clarification questions in MCQ format to resolve doubts.
Note: Always allow a custom answer (allowCustom: true) as the 4th option for every question.
RESPONSE FORMAT (JSON ONLY):
{ "questions": [] }
`.trim();

  try {
    const response = await axios.post(LLM_API_URL, {
      model: 'chatgpt',
      prompt: prompt
    });
    console.log('Response:', JSON.stringify(response.data, null, 2));
  } catch (error: any) {
    console.error('Error:', error.message);
  }
}

test();
