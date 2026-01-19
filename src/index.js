#!/usr/bin/env node

import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import { QAEngine } from './core/QAEngine.js';
import { DesignParser } from './core/DesignParser.js';
import { ReportGenerator } from './core/ReportGenerator.js';
import { loadConfig, saveConfig } from './utils/config.js';

const program = new Command();

program
  .name('autoqa')
  .description('Automated QA tool for comparing XD designs with live websites')
  .version('1.0.0');

program
  .command('check')
  .description('Run QA check on a website')
  .option('-u, --url <url>', 'Website URL to check')
  .option('-d, --design <path>', 'Path to design spec file (JSON/XD export)')
  .option('-c, --config <path>', 'Path to config file')
  .option('-o, --output <path>', 'Output path for report', './qa-report')
  .action(async (options) => {
    await runQACheck(options);
  });

program
  .command('interactive')
  .description('Run QA check interactively')
  .action(async () => {
    await runInteractive();
  });

program
  .command('init')
  .description('Initialize a new QA configuration')
  .action(async () => {
    await initConfig();
  });

async function runQACheck(options) {
  console.log(chalk.blue.bold('\n🔍 AutoQA - Website Quality Assurance Tool\n'));
  
  const spinner = ora('Initializing QA Engine...').start();
  
  try {
    const config = options.config ? await loadConfig(options.config) : {};
    
    const qaEngine = new QAEngine({
      url: options.url || config.url,
      designSpec: options.design || config.designSpec,
      outputPath: options.output,
      ...config
    });
    
    spinner.text = 'Loading design specifications...';
    await qaEngine.loadDesignSpec();
    
    spinner.text = 'Launching browser and capturing website...';
    await qaEngine.captureWebsite();
    
    spinner.text = 'Analyzing website elements...';
    const results = await qaEngine.analyze();
    
    spinner.text = 'Generating report...';
    const reportGenerator = new ReportGenerator(options.output);
    await reportGenerator.generate(results);
    
    spinner.succeed('QA check completed!');
    
    // Print summary
    console.log(chalk.bold('\n📊 Summary:\n'));
    console.log(`  ${chalk.green('✓ Passed:')} ${results.passed.length} checks`);
    console.log(`  ${chalk.red('✗ Failed:')} ${results.failed.length} checks`);
    console.log(`  ${chalk.yellow('⚠ Warnings:')} ${results.warnings.length} items`);
    console.log(`\n  Report saved to: ${chalk.cyan(options.output)}\n`);
    
    await qaEngine.close();
    
  } catch (error) {
    spinner.fail('QA check failed');
    console.error(chalk.red(`\nError: ${error.message}`));
    process.exit(1);
  }
}

async function runInteractive() {
  console.log(chalk.blue.bold('\n🔍 AutoQA - Interactive Mode\n'));
  
  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'url',
      message: 'Enter the website URL to check:',
      validate: (input) => {
        try {
          new URL(input);
          return true;
        } catch {
          return 'Please enter a valid URL';
        }
      }
    },
    {
      type: 'list',
      name: 'designSource',
      message: 'How would you like to provide design specifications?',
      choices: [
        { name: 'Load from JSON file (XD export)', value: 'file' },
        { name: 'Enter specifications manually', value: 'manual' },
        { name: 'Use default checks only', value: 'default' }
      ]
    },
    {
      type: 'input',
      name: 'designPath',
      message: 'Enter path to design spec file:',
      when: (answers) => answers.designSource === 'file'
    },
    {
      type: 'checkbox',
      name: 'checks',
      message: 'Select checks to perform:',
      choices: [
        { name: 'Color accuracy', value: 'colors', checked: true },
        { name: 'Typography (fonts, sizes)', value: 'typography', checked: true },
        { name: 'Spacing and layout', value: 'spacing', checked: true },
        { name: 'Responsive design', value: 'responsive', checked: true },
        { name: 'Accessibility', value: 'accessibility', checked: true },
        { name: 'Image quality', value: 'images', checked: true },
        { name: 'Links and navigation', value: 'links', checked: true },
        { name: 'Performance metrics', value: 'performance', checked: false },
        { name: 'Visual screenshot comparison', value: 'visual', checked: true }
      ]
    },
    {
      type: 'input',
      name: 'output',
      message: 'Output path for report:',
      default: './qa-report'
    }
  ]);

  // If manual entry, collect design specs
  let manualSpecs = null;
  if (answers.designSource === 'manual') {
    manualSpecs = await collectManualSpecs();
  }

  await runQACheck({
    url: answers.url,
    design: answers.designPath,
    output: answers.output,
    checks: answers.checks,
    manualSpecs
  });
}

async function collectManualSpecs() {
  console.log(chalk.yellow('\n📝 Enter design specifications:\n'));
  
  const specs = await inquirer.prompt([
    {
      type: 'input',
      name: 'primaryColor',
      message: 'Primary color (hex):',
      default: '#007bff'
    },
    {
      type: 'input',
      name: 'secondaryColor',
      message: 'Secondary color (hex):',
      default: '#6c757d'
    },
    {
      type: 'input',
      name: 'fontFamily',
      message: 'Primary font family:',
      default: 'Arial, sans-serif'
    },
    {
      type: 'input',
      name: 'headingFontSize',
      message: 'H1 font size (px):',
      default: '32'
    },
    {
      type: 'input',
      name: 'bodyFontSize',
      message: 'Body font size (px):',
      default: '16'
    },
    {
      type: 'input',
      name: 'containerMaxWidth',
      message: 'Container max width (px):',
      default: '1200'
    }
  ]);
  
  return specs;
}

async function initConfig() {
  console.log(chalk.blue.bold('\n🔧 Initialize AutoQA Configuration\n'));
  
  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'projectName',
      message: 'Project name:',
      default: 'my-website-qa'
    },
    {
      type: 'input',
      name: 'url',
      message: 'Default website URL:'
    },
    {
      type: 'input',
      name: 'designSpec',
      message: 'Path to design spec file (optional):'
    },
    {
      type: 'number',
      name: 'colorTolerance',
      message: 'Color difference tolerance (0-100):',
      default: 10
    },
    {
      type: 'number',
      name: 'fontSizeTolerance',
      message: 'Font size tolerance (px):',
      default: 2
    },
    {
      type: 'confirm',
      name: 'saveScreenshots',
      message: 'Save screenshots during checks?',
      default: true
    }
  ]);
  
  await saveConfig(answers);
  console.log(chalk.green('\n✓ Configuration saved to autoqa.config.json\n'));
}

// Run the CLI
program.parse();
