import { TaskHandler, TaskContext, TaskResponse } from '../index';

export class DelayHandler extends TaskHandler {
  readonly type = 'processing.delay';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    const startTime = this.startTime();
    const delayMs = payload.settings?.delayMs || 2000;

    console.log(`[Delay] Waiting for ${delayMs}ms...`);

    // Wait for the requested duration
    await new Promise(resolve => setTimeout(resolve, delayMs));

    // Forward the payload data unchanged
    // We return everything inside data; the downstream nodes will receive it 
    // based on the port they are connected to or top-level keys.
    return {
      success: true,
      data: {
        output: payload.input || payload,
        ...payload
      },
      executionTime: this.endTime(startTime)
    };
  }
}
