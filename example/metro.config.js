const path = require('path');
const { getDefaultConfig } = require('@react-native/metro-config');
const { getConfig } = require('react-native-builder-bob/metro-config');
const pkg = require('../package.json');

const root = path.resolve(__dirname, '..');

// Packages that should be resolved from the example's node_modules
// to prevent duplicate copies (especially React hooks issues)
const modules = ['react', 'react-native', '@types/react'];

/**
 * Metro configuration
 * https://facebook.github.io/metro/docs/configuration
 *
 * @type {import('metro-config').MetroConfig}
 */
const baseConfig = getConfig(getDefaultConfig(__dirname), {
  root,
  pkg,
  project: __dirname,
});

// Fix blockList for Windows: builder-bob generates forward-slash regexes
// that don't match Windows backslash paths. We rebuild the blockList
// using platform-aware path separators.
const escapedRoot = root.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sep = '[/\\\\]'; // match both forward and back slashes
const blockPatterns = modules.map(
  (m) =>
    new RegExp(
      `^${escapedRoot}${sep}node_modules${sep}${m.replace('/', sep)}${sep}.*$`
    )
);

// Merge with any existing blockList patterns (e.g. from default config)
const existingBlockList = baseConfig.resolver?.blockList;
const allPatterns = [...blockPatterns];
if (existingBlockList) {
  // blockList can be a single RegExp or an array
  if (Array.isArray(existingBlockList)) {
    allPatterns.push(...existingBlockList);
  } else if (existingBlockList instanceof RegExp) {
    allPatterns.push(existingBlockList);
  }
}

module.exports = {
  ...baseConfig,
  resolver: {
    ...baseConfig.resolver,
    blockList: allPatterns,
    // Ensure example's node_modules is checked first
    nodeModulesPaths: [
      path.resolve(__dirname, 'node_modules'),
      ...(baseConfig.resolver?.nodeModulesPaths || []),
    ],
  },
};
