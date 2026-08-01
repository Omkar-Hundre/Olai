import fs from 'fs';
import path from 'path';
import readline from 'readline';

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const question = (query: string): Promise<string> => new Promise((resolve) => rl.question(query, resolve));

async function main() {
    console.log("--- OLAI Backend Task Scaffolder ---");

    const taskId = await question("Task ID (Must identically match the frontend node ID, e.g. 'utility.pdf-processor'): ");
    if (!taskId) return rl.close();

    const parts = taskId.split('.');
    if (parts.length < 2) {
        console.error("Format must be category.node-name");
        return rl.close();
    }

    const category = parts[0];
    const name = parts[1];

    const className = name.split('-').map((word: string) => word.charAt(0).toUpperCase() + word.slice(1)).join('') + 'Handler';

    const outDir = path.join(__dirname, '..', 'src', 'tasks', category);

    if (!fs.existsSync(outDir)) {
        fs.mkdirSync(outDir, { recursive: true });
    }

    const handlerPath = path.join(outDir, `${name}.handler.ts`);
    if (fs.existsSync(handlerPath)) {
        console.error(`\nError: Handler already exists at ${handlerPath}`);
        rl.close();
        return;
    }

    const template = `import { TaskHandler, TaskContext, TaskResponse } from '../index';

export interface ${className}Payload {
    inputData: any;
    settings: any;
}

export class ${className} extends TaskHandler<${className}Payload> {
    readonly type = '${taskId}';

    async handle(payload: ${className}Payload, context: TaskContext): Promise<TaskResponse> {
        const startTime = this.startTime();

        try {
            // Scaffolded Task Logic
            
            return {
                success: true,
                data: {
                    text: 'Processed by ${className}',
                    payload
                },
                executionTime: this.endTime(startTime),
            };

        } catch (error: any) {
            return {
                success: false,
                error: error.message || '${className} failed',
                executionTime: this.endTime(startTime),
            };
        }
    }
}
`;

    fs.writeFileSync(handlerPath, template, 'utf8');

    console.log(`\nSuccess! Backend boilerplate created at:\\n${handlerPath}`);
    console.log(`\nThe handler will be auto-discovered by the TaskRegistry upon application restart.`);
    rl.close();
}

main();
