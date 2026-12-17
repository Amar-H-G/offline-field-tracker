const rnPreset = require('@react-native/jest-preset/jest-preset');

const babelTransformer = rnPreset.transform['^.+\\.(js|ts|tsx)$'];

module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['./jest.setup.js'],
  transform: {
    ...rnPreset.transform,
    '^.+\\.(js|jsx|ts|tsx)$': babelTransformer,
  },
  transformIgnorePatterns: [
    'node_modules/(?!(jest-)?react-native|@react-native(-community)?|@react-navigation|@react-native-async-storage|react-native-safe-area-context|react-native-screens)/',
  ],
};
