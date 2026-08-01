import { TaskHandler, TaskContext, TaskResponse } from '../index';

export class NotionHandler extends TaskHandler {
  readonly type = 'productivity.notion';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    const startTime = this.startTime();

    try {
      const settings = payload.settings || {};
      const inputText = payload.text || '';
      const inputData = payload.data || {};
      
    // ─── Browser Automation Mode (Session-Aware) ───────────────────
    const axios = require('axios');
    const action = settings.action || 'create_page';
    const automationId = 'notion'; // e.g. 'zerodha', 'whatsapp', 'gmail'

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
    const url = settings.url || 'https://notion.so';
    const title = settings.title || '';
    const content = settings.content || '';
    const db_url = settings.db_url || '';

    let finalUrl = url;
    
      const params = new URLSearchParams();
      if (typeof title === 'string' && title) params.append('title', title);
      if (typeof content === 'string' && content) params.append('content', content);
      if (typeof db_url === 'string' && db_url) params.append('db_url', db_url);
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
        error: error.message || 'Notion Workspace execution failed',
        executionTime: this.endTime(startTime),
      };
    }
  }
}
