'use strict';

const fs = require('node:fs');
const path = require('node:path');

function canonicalPath(location) {
    const absolute = path.resolve(location);
    try {
        return fs.realpathSync.native(absolute);
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        const parent = path.dirname(absolute);
        if (parent === absolute) throw error;
        return path.join(canonicalPath(parent), path.basename(absolute));
    }
}

function separateTestProfile(requested, live) {
    if (!path.isAbsolute(requested)) throw Error('Choose an absolute path for the BusyBodyzOffice test profile.');
    const testPath = canonicalPath(requested);
    const livePath = canonicalPath(live);
    const normalize = value => process.platform === 'win32' ? value.toLowerCase() : value;
    const inside = (parent, candidate) => {
        const relative = path.relative(normalize(parent), normalize(candidate));
        return relative === '' || (!path.isAbsolute(relative) && relative !== '..' &&
            !relative.startsWith('..' + path.sep));
    };
    if (inside(livePath, testPath) || inside(testPath, livePath)) {
        throw Error('Choose a test profile folder separate from the live profile.');
    }
    return testPath;
}

module.exports = { separateTestProfile };
