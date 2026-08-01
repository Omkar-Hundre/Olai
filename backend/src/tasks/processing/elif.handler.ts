import { TaskHandler, TaskContext, TaskResponse } from '../index';

export class ElifHandler extends TaskHandler {
  readonly type = 'logic.elif';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    const startTime = this.startTime();

    try {
      const rawBranches = payload.settings?.branches || '[]';
      let branches: { name: string; condition: string }[];

      try {
        branches = typeof rawBranches === 'string' ? JSON.parse(rawBranches) : rawBranches;
        if (!Array.isArray(branches)) throw new Error('branches must be a JSON array');
      } catch (parseErr: any) {
        return {
          success: false,
          error: `Invalid branches JSON: ${parseErr.message}`,
          executionTime: this.endTime(startTime),
        };
      }

      const inputText = payload.text || '';
      const inputData = payload.data || {};
      const inputFiles = payload.files || [];
      const input = { text: inputText, data: inputData, files: inputFiles };

      // Evaluate conditions top-to-bottom using sandboxed vm
      const vm = require('vm');
      for (const branch of branches) {
        try {
          const sandbox = { input, result: false };
          vm.createContext(sandbox);
          vm.runInContext(`result = Boolean(${branch.condition})`, sandbox, { timeout: 2000 });
          if (sandbox.result) {
            console.log(`[Elif] Branch matched: "${branch.name}" (${branch.condition})`);
            return {
              success: true,
              data: {
                text: inputText,
                data: inputData,
                files: inputFiles,
                selectedOutput: branch.name,
              },
              executionTime: this.endTime(startTime),
            };
          }
        } catch (evalErr: any) {
          console.warn(`[Elif] Error evaluating branch "${branch.name}": ${evalErr.message}`);
          // Continue to next branch
        }
      }

      // No condition matched → else
      console.log(`[Elif] No conditions matched, using "else" branch.`);
      return {
        success: true,
        data: {
          text: inputText,
          data: inputData,
          files: inputFiles,
          selectedOutput: 'else',
        },
        executionTime: this.endTime(startTime),
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Elif execution failed',
        executionTime: this.endTime(startTime),
      };
    }
  }
}
