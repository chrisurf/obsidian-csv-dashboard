module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>/tests"],
  testMatch: ["**/*.test.ts"],
  // tsconfig.json has no ambient types (like Obsidian's scan); tests add Jest and Node.
  transform: { "^.+\\.ts$": ["ts-jest", { tsconfig: "tsconfig.test.json" }] },
  moduleNameMapper: {
    "^obsidian$": "<rootDir>/tests/mocks/obsidian.ts",
  },
};
