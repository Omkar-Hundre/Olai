import fs from 'fs';
import path from 'path';
import readline from 'readline';

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const question = (query) => new Promise((resolve) => rl.question(query, resolve));

async function main() {
    console.log("--- OLAI Frontend Node Scaffolder ---");

    const nodeName = await question("Node Name (e.g. PDF Processor): ");
    if (!nodeName) return rl.close();

    const category = await question("Category (e.g. AI, io, Processing, utility): ");
    if (!category) return rl.close();

    const requiresInputStr = await question("Does this node require upstream input? (y/n): ");
    const requiresInput = requiresInputStr.toLowerCase() === 'y';

    const categorySafe = category.toLowerCase().replace(/[^a-z0-9]/g, '');
    const idSafe = nodeName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const fullId = `${categorySafe}.${idSafe}`;

    const outDir = path.join(__dirname, '..', 'src', 'nodes', categorySafe, idSafe);

    if (fs.existsSync(outDir)) {
        console.error(`\nError: Directory already exists at ${outDir}`);
        rl.close();
        return;
    }

    fs.mkdirSync(outDir, { recursive: true });

    const template = `import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

export const metadata: NodeDefinition = {
    id: '${fullId}',
    label: '${nodeName}',
    category: '${category === 'io' ? 'Input / Output' : category}',
    icon: 'Brain', // TODO: Change lucide-react icon name if needed
    description: 'A newly scaffolded node for processing.',
    requiresInput: ${requiresInput},
    inputs: [
        ${requiresInput ? `{ name: 'in', type: 'any', required: true }` : ''}
    ],
    outputs: [
        { name: 'out', type: 'any' }
    ],
    settingsSchema: [
        {
            key: 'systemPrompt',
            label: 'System Prompt',
            type: 'textarea',
            default: 'You are a helpful assistant.'
        }
    ]
};

export const executor: ExecutionHandler = async (input, settings, nodeData, { updateNodeData, addActivity }) => {
    // Scaffolded execution logic
    
    // Simulate Work
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    return {
        text: 'Scaffolded execution complete',
        format: 'text'
    };
};
`;

    const indexPath = path.join(outDir, 'index.ts');
    fs.writeFileSync(indexPath, template, 'utf8');

    console.log(`\nSuccess! Frontend boilerplate created at:\\n${indexPath}`);
    console.log(`\nThe node will be auto-discovered by Vite immediately upon refresh.`);
    rl.close();
}

main();
