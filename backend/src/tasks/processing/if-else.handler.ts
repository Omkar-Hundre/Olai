import { TaskHandler, TaskContext, TaskResponse } from '../index';

export class IfElseHandler extends TaskHandler {
  readonly type = 'logic.if-else';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    console.log(`[IfElse] Triggered with payload keys:`, Object.keys(payload || {}));
    
    // ==========================================================
    // 💡 YOUR CUSTOM BACKEND SCRIPT CONNECTION GOES HERE
    // You can write internal Node.js code, OR use 'child_process' 
    // to execute external Python / C++ / Bash / hardware drivers.
    // 
    // Example Node 'child_process' to execute a Python script:
    //
    // const { execSync } = require('child_process');
    // const result = execSync(`python my_script.py "${JSON.stringify(payload)}"`).toString();
    // return { success: true, data: result };
    // ==========================================================

    const startTime = this.startTime();
    try {
      const condition = payload.settings?.condition || 'true';
      const input = {
        text: payload.text || '',
        data: payload.data || {},
        files: payload.files || []
      };

      // Simple JS evaluation using the vm module or similar. 
      // For backend we use a simple functional approach.
      const isTrue = new Function('input', `"use strict"; return Boolean(${condition});`)(input);
      const selectedOutput = isTrue ? 'true' : 'false';

      return {
        success: true,
        data: {
          ...input,
          selectedOutput
        },
        executionTime: this.endTime(startTime),
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Condition evaluation failed',
        executionTime: this.endTime(startTime),
      };
    }
  }
}
