import fs from 'fs/promises';
import path from 'path';

const CONFIG_FILENAME = 'autoqa.config.json';

export async function loadConfig(configPath) {
  try {
    const fullPath = configPath || path.join(process.cwd(), CONFIG_FILENAME);
    const content = await fs.readFile(fullPath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return {};
    }
    throw error;
  }
}

export async function saveConfig(config, configPath) {
  const fullPath = configPath || path.join(process.cwd(), CONFIG_FILENAME);
  await fs.writeFile(fullPath, JSON.stringify(config, null, 2));
}

export function mergeConfig(defaults, userConfig) {
  return {
    ...defaults,
    ...userConfig,
    viewports: userConfig.viewports || defaults.viewports,
    checks: userConfig.checks || defaults.checks
  };
}

export const defaultConfig = {
  colorTolerance: 10,
  fontSizeTolerance: 2,
  spacingTolerance: 5,
  visualThreshold: 0.1,
  viewports: [
    { name: 'mobile', width: 375, height: 812 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'desktop', width: 1440, height: 900 }
  ],
  checks: [
    'colors',
    'typography',
    'spacing',
    'responsive',
    'accessibility',
    'images',
    'links',
    'visual'
  ],
  saveScreenshots: true,
  generateReport: true
};
