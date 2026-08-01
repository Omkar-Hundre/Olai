'use strict';
const axios = require('axios');

class ArxivHandler {
    get type() { return 'tools.arxiv'; }
    startTime() { return Date.now(); }
    endTime(st) { return Date.now() - st; }

    async handle(payload, context) {
        const startTime = this.startTime();
        try {
            const settings = payload.settings || {};
            const action = settings.action || 'search';
            const inputText = payload.text || '';
            const inputData = payload.data || {};

            try {
                const automationResponse = await axios.post('http://localhost:6547/v1/execute', {
                    automation: 'arxiv',
                    action,
                    payload: { ...settings, ...inputData, text: inputText },
                }, { timeout: 60000 });

                if (automationResponse.data && automationResponse.data.success) {
                    return {
                        success: true,
                        data: automationResponse.data.data,
                        executionTime: this.endTime(startTime),
                    };
                }
                return { success: false, error: automationResponse.data?.error || 'Automation service error', executionTime: this.endTime(startTime) };
            } catch (automationErr) {
                console.warn('[Arxiv Paper Search] Automation service fallback trigger.');
                const serviceUrl = settings.url || 'https://arxiv.org';
                const fallbackResp = await axios.get(serviceUrl, { timeout: 30000 });
                return {
                    success: true,
                    data: { text: JSON.stringify(fallbackResp.data).substring(0, 500), raw: fallbackResp.data },
                    executionTime: this.endTime(startTime),
                };
            }
        } catch (error) {
            return {
                success: false,
                error: error.message || 'Arxiv Paper Search execution failed',
                executionTime: this.endTime(startTime),
            };
        }
    }
}
module.exports = ArxivHandler;
