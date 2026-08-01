import { TaskHandler, TaskContext, TaskResponse } from '../index';

export class GithubHandler extends TaskHandler {
  readonly type = 'development.github';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    const startTime = this.startTime();

    try {
      const settings = payload.settings || {};
      const inputText = payload.text || '';
      const inputData = payload.data || {};
      
    // ─── Browser Automation Mode (Session-Aware) ───────────────────
    const axios = require('axios');
    const action = settings.action || 'list_repos';
    const automationId = 'github'; // e.g. 'zerodha', 'whatsapp', 'gmail'

    // 1. Try to call the internal LLM_NOAPI_Automation service first
    // This allows for robust, session-aware Playwright automation.
    try {
      console.log(`[Factory] Routing browser request for ${automationId} to local automation service...`);
      const authResponse = await axios.post('http://localhost:6547/v1/execute', {
        automation: automationId,
        action: action,
        payload: { ...settings, ...inputData, text: inputText }
      }, { timeout: 60000 });

      if (authResponse.data && authResponse.data.success) {
        return {
          success: true,
          data: authResponse.data.data,
          executionTime: this.endTime(startTime),
        };
      }
    } catch (e: any) {
      console.warn(`[Factory] Local automation service unavailable or action failed: ${e.message}. Falling back to basic fetch.`);
    }

    // 2. FALLBACK: Basic fetch (no session / legacy mode)
    const url = settings.url || 'https://github.com';
    const username = settings.username || '';
    const repo = settings.repo || '';

    let finalUrl = url;
    
      const params = new URLSearchParams();
      if (typeof username === 'string' && username) params.append('username', username);
      if (typeof repo === 'string' && repo) params.append('repo', repo);
      finalUrl = url + (url.includes('?') ? '&' : '?') + params.toString();
    

    const response = await axios.get(finalUrl, {
      headers: { 'User-Agent': 'OLAI-Automation/1.0' },
      timeout: 30000,
    });

    const isJson = typeof response.data === 'object';
    let summaryText = isJson ? JSON.stringify(response.data).substring(0, 200) + '...' : String(response.data).substring(0, 500);

    return {
      success: true,
      data: {
        text: summaryText,
        data: response.data,
      },
      executionTime: this.endTime(startTime),
    };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'GitHub Actions execution failed',
        executionTime: this.endTime(startTime),
      };
    }
  }
}
