/**
 * setup_profiles.js
 * 
 * Interactive script to set up multiple browser profiles for orchestration.
 * Each profile gets its own persistent browser data directory with all 3 model tabs.
 * 
 * Usage: node setup_profiles.js
 */

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const readline = require('readline');

const config = require('./src/core/config');
const pluginLoader = require('./src/core/PluginLoader');

// Pre-load all available plugins (chatgpt, gemini, claude, whatsapp, etc.)
pluginLoader.loadAll();

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function ask(question) {
    return new Promise(resolve => rl.question(question, resolve));
}

function getExistingProfiles() {
    const dataDir = config.userDataDir;
    if (!fs.existsSync(dataDir)) return [];

    return fs.readdirSync(dataDir)
        .filter(name => name.startsWith('profile_'))
        .map(name => parseInt(name.replace('profile_', ''), 10))
        .filter(idx => !isNaN(idx))
        .sort((a, b) => a - b);
}

async function setupProfile(profileIndex) {
    const profileDir = path.join(config.userDataDir, `profile_${profileIndex}`);
    console.log(`\n${'='.repeat(60)}`);
    console.log(`  PROFILE ${profileIndex}`);
    console.log(`  Directory: ${profileDir}`);
    console.log(`${'='.repeat(60)}\n`);

    console.log('  Opening browser window...');
    const context = await chromium.launchPersistentContext(profileDir, {
        headless: false,
        args: ['--disable-blink-features=AutomationControlled']
    });

    // Disable default navigation timeout (0 = infinite) to allow manual login
    context.setDefaultNavigationTimeout(0);
    context.setDefaultTimeout(0);

    const plugins = pluginLoader.getNames();
    const pages = [];

    for (const name of plugins) {
        const plugin = pluginLoader.get(name);
        const url = plugin.selectors?.url;

        if (!url) {
            console.warn(`  [Warning] Skipping ${name} — no "url" found in selectors.json`);
            continue;
        }

        console.log(`  Opening tab: ${name} -> ${url}`);
        const page = await context.newPage();
        await page.goto(url);
        pages.push(page);
    }

    // Close the default blank tab if it exists
    const allPages = context.pages();
    for (const p of allPages) {
        if (p.url() === 'about:blank') {
            await p.close();
        }
    }

    console.log(`\n  ✅ All ${plugins.length} automation tabs are open for Profile ${profileIndex}.`);
    console.log(`  📝 Please log in to your accounts (e.g. ChatGPT, Gemini, WhatsApp) in the browser window.`);
    console.log(`  ⏳ When you are done logging in, come back here and press Enter.\n`);

    await ask(`  Press ENTER when done with Profile ${profileIndex}... `);

    console.log(`  Closing Profile ${profileIndex} browser...`);
    await context.close();
    console.log(`  ✅ Profile ${profileIndex} saved successfully!\n`);
}

async function main() {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`  LLM NO-API — Multi-Profile Setup Wizard`);
    console.log(`${'='.repeat(60)}`);
    console.log(`\n  This script will create additional browser profiles for`);
    console.log(`  multi-agent orchestration. Each profile will open a Chrome`);
    console.log(`  window where you can log in to all loaded automations.`);
    console.log(`\n  NOTE: Profile 0 (universal_profile) is your default profile`);
    console.log(`  that opens with 'npm start'. This script creates EXTRA`);
    console.log(`  profiles starting from Profile 1.\n`);

    const existing = getExistingProfiles();
    if (existing.length > 0) {
        console.log(`  Detected ${existing.length} existing profiles: ${existing.join(', ')}`);
        console.log(`  (To add the next profile automatically, input '0')\n`);
    }

    const countStr = await ask('  How many EXTRA profiles do you want to create? (Input 0 to append 1) ');
    const inputCount = parseInt(countStr, 10);

    if (isNaN(inputCount)) {
        console.log('\n  Invalid input. Exiting.');
        rl.close();
        return;
    }

    let startIndex, endIndex;

    if (inputCount === 0) {
        const nextIdx = existing.length > 0 ? Math.max(...existing) + 1 : 1;
        console.log(`\n  Append mode detected. Next available profile is ${nextIdx}.`);
        startIndex = nextIdx;
        endIndex = nextIdx;
    } else {
        startIndex = 1;
        endIndex = inputCount;
    }

    console.log(`\n  Will process profile(s): ${startIndex} through ${endIndex}`);
    console.log(`  Each profile will open ONE AT A TIME so you can log in.\n`);

    for (let i = startIndex; i <= endIndex; i++) {
        await setupProfile(i);
    }

    console.log(`${'='.repeat(60)}`);
    console.log(`  🎉 ALL DONE! Profile(s) ${startIndex} to ${endIndex} set up.`);
    console.log(`  `);
    console.log(`  Your profiles are stored in:`);
    console.log(`    Default:   browser_data/universal_profile`);

    const updatedProfiles = getExistingProfiles();
    updatedProfiles.forEach(idx => {
        console.log(`    Profile ${idx}: browser_data/profile_${idx}`);
    });

    console.log(`  `);
    console.log(`  To use them in orchestration, send a request to:`);
    console.log(`    POST /v1/orchestrate`);
    console.log(`    { "tasks": [{ "model": "chatgpt", "prompt": "...", "quantity": ${Math.max(...updatedProfiles, 0) + 1} }] }`);
    console.log(`${'='.repeat(60)}\n`);

    rl.close();
}

main().catch(err => {
    console.error('Error:', err);
    rl.close();
    process.exit(1);
});
