'use strict';

const { spawnSync } = require('node:child_process');
const { homedir } = require('node:os');
const path = require('node:path');
const electron = require('electron');

const mode = process.argv[2];
if (!['live', 'test'].includes(mode)) {
    console.error('Choose live or test mode.');
    process.exitCode = 1;
} else {
    const env = { ...process.env };
    if (mode === 'test') {
        const root = env.LOCALAPPDATA || path.join(homedir(), '.local', 'share');
        env.BUSYBODYZ_TEST_PROFILE = path.join(root, 'BusyBodyzOffice-Production-Test');
        console.log('Test profile: ' + env.BUSYBODYZ_TEST_PROFILE);
    } else {
        delete env.BUSYBODYZ_TEST_PROFILE;
        console.log('Opening the live BusyBodyzOffice profile.');
    }
    const result = spawnSync(electron, ['.'], { cwd: __dirname, env, stdio: 'inherit' });
    if (result.error) console.error(result.error.message);
    process.exitCode = result.status ?? 1;
}
