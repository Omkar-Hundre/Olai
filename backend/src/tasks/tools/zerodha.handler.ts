import { TaskHandler, TaskContext, TaskResponse } from '../index';

export class ZerodhaHandler extends TaskHandler {
  readonly type = 'finance.zerodha';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    const startTime = this.startTime();

    try {
      const settings = payload.settings || {};
      const inputText = payload.text || '';
      const inputData = payload.data || {};
      
    // ─── Browser Automation Mode (Session-Aware) ───────────────────
    const axios = require('axios');
    const action = settings.action || 'check_portfolio';
    const automationId = 'zerodha'; // e.g. 'zerodha', 'whatsapp', 'gmail'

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
    const url = settings.url || 'https://kite.zerodha.com';
    const account_id = settings.account_id || '';
    const symbol = settings.symbol || '';
    const quantity = settings.quantity || '1';
    const order_type = settings.order_type || 'BUY';

    let finalUrl = url;
    
      const params = new URLSearchParams();
      if (typeof account_id === 'string' && account_id) params.append('account_id', account_id);
      if (typeof symbol === 'string' && symbol) params.append('symbol', symbol);
      if (typeof quantity === 'string' && quantity) params.append('quantity', quantity);
      if (typeof order_type === 'string' && order_type) params.append('order_type', order_type);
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
        error: error.message || 'Zerodha Kite execution failed',
        executionTime: this.endTime(startTime),
      };
    }
  }
}
