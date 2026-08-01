const { chromium } = require('playwright');
const path = require('path');
const config = require('./core/config');
const readline = require('readline');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

async function runSetup() {
    console.log(`Setting up a universal session for all models...`);
    // Config now returns absolute path for userDataDir
    const userDataDir = path.join(config.browser.userDataDir, 'universal_profile');

    const context = await chromium.launchPersistentContext(userDataDir, {
        headless: false,
        args: ['--disable-blink-features=AutomationControlled']
    });

    const models = Object.keys(config.models);
    const pages = context.pages();

    // Use the first page for the first model, then open new tabs for others
    for (let i = 0; i < models.length; i++) {
        const modelName = models[i];
        const modelConfig = config.models[modelName];
        console.log(`Opening ${modelName}: ${modelConfig.url}`);

        let page;
        if (i === 0 && pages.length > 0) {
            page = pages[0];
        } else {
            page = await context.newPage();
        }
        await page.goto(modelConfig.url);
    }

    console.log(`\nBrowser opened with all 3 platforms in separate tabs.`);
    console.log(`Please log in manually to EACH platform.`);

    await new Promise((resolve) => {
        rl.question('\nOnce you have logged in to ALL platforms, press ENTER here to save and close...', () => {
            resolve();
        });
    });

    await context.close();
    console.log(`Universal session saved successfully!\n`);
    rl.close();
    process.exit(0);
}

runSetup();
