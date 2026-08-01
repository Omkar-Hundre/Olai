import { TaskHandler, TaskContext, TaskResponse } from '../index';

export class WhatsappTriggerHandler extends TaskHandler {
  readonly type = 'triggers.whatsapp-trigger';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    console.log(`[WhatsappTrigger] Triggered with payload keys:`, Object.keys(payload || {}));
    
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

    return {
      success: true,
      data: {
        message: 'WhatsApp Trigger execution completed. Replace this code with your custom Python/JS integration.',
        receivedPayload: payload
      }
    };
  }
}
