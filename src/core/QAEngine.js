import puppeteer from 'puppeteer';
import { DesignParser } from './DesignParser.js';
import { ColorChecker } from '../checkers/ColorChecker.js';
import { TypographyChecker } from '../checkers/TypographyChecker.js';
import { SpacingChecker } from '../checkers/SpacingChecker.js';
import { AccessibilityChecker } from '../checkers/AccessibilityChecker.js';
import { ResponsiveChecker } from '../checkers/ResponsiveChecker.js';
import { VisualChecker } from '../checkers/VisualChecker.js';
import { LinkChecker } from '../checkers/LinkChecker.js';
import { ImageChecker } from '../checkers/ImageChecker.js';
import fs from 'fs/promises';
import path from 'path';

export class QAEngine {
  constructor(options = {}) {
    this.url = options.url;
    this.designSpecPath = options.designSpec;
    this.outputPath = options.outputPath || './qa-report';
    this.manualSpecs = options.manualSpecs;
    this.checks = options.checks || [
      'colors', 'typography', 'spacing', 'responsive', 
      'accessibility', 'images', 'links', 'visual'
    ];
    this.config = {
      colorTolerance: options.colorTolerance || 10,
      fontSizeTolerance: options.fontSizeTolerance || 2,
      spacingTolerance: options.spacingTolerance || 5,
      viewports: options.viewports || [
        { name: 'mobile', width: 375, height: 812 },
        { name: 'tablet', width: 768, height: 1024 },
        { name: 'desktop', width: 1440, height: 900 }
      ],
      ...options
    };
    
    this.browser = null;
    this.page = null;
    this.designSpec = null;
    this.capturedData = null;
  }

  async loadDesignSpec() {
    const parser = new DesignParser();
    
    if (this.manualSpecs) {
      this.designSpec = parser.parseManualSpecs(this.manualSpecs);
    } else if (this.designSpecPath) {
      this.designSpec = await parser.parseFile(this.designSpecPath);
    } else {
      // Use default/empty spec for basic checks
      this.designSpec = parser.getDefaultSpec();
    }
    
    return this.designSpec;
  }

  async captureWebsite() {
    // Ensure output directory exists
    await fs.mkdir(this.outputPath, { recursive: true });
    await fs.mkdir(path.join(this.outputPath, 'screenshots'), { recursive: true });
    
    this.browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    this.page = await this.browser.newPage();
    
    // Set desktop viewport first
    await this.page.setViewport({ width: 1440, height: 900 });
    
    await this.page.goto(this.url, { 
      waitUntil: 'networkidle2',
      timeout: 30000 
    });
    
    // Capture page data
    this.capturedData = await this.capturePageData();
    
    // Take screenshots for different viewports
    this.capturedData.screenshots = {};
    for (const viewport of this.config.viewports) {
      await this.page.setViewport({ 
        width: viewport.width, 
        height: viewport.height 
      });
      await this.page.waitForTimeout(500); // Wait for responsive adjustments
      
      const screenshotPath = path.join(
        this.outputPath, 
        'screenshots', 
        `${viewport.name}.png`
      );
      await this.page.screenshot({ 
        path: screenshotPath, 
        fullPage: true 
      });
      this.capturedData.screenshots[viewport.name] = screenshotPath;
    }
    
    return this.capturedData;
  }

  async capturePageData() {
    return await this.page.evaluate(() => {
      const data = {
        url: window.location.href,
        title: document.title,
        elements: [],
        colors: new Set(),
        fonts: new Set(),
        images: [],
        links: [],
        headings: [],
        buttons: [],
        inputs: []
      };

      // Helper to get computed styles
      const getStyles = (el) => {
        const computed = window.getComputedStyle(el);
        return {
          color: computed.color,
          backgroundColor: computed.backgroundColor,
          fontFamily: computed.fontFamily,
          fontSize: computed.fontSize,
          fontWeight: computed.fontWeight,
          lineHeight: computed.lineHeight,
          margin: computed.margin,
          padding: computed.padding,
          width: computed.width,
          height: computed.height,
          display: computed.display,
          position: computed.position
        };
      };

      // Capture all visible elements with their styles
      const allElements = document.querySelectorAll('*');
      allElements.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const styles = getStyles(el);
          data.colors.add(styles.color);
          data.colors.add(styles.backgroundColor);
          data.fonts.add(styles.fontFamily);
        }
      });

      // Capture headings
      document.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((el) => {
        const rect = el.getBoundingClientRect();
        data.headings.push({
          tag: el.tagName.toLowerCase(),
          text: el.textContent.trim().substring(0, 100),
          styles: getStyles(el),
          rect: { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
        });
      });

      // Capture images
      document.querySelectorAll('img').forEach((el) => {
        data.images.push({
          src: el.src,
          alt: el.alt,
          naturalWidth: el.naturalWidth,
          naturalHeight: el.naturalHeight,
          displayWidth: el.width,
          displayHeight: el.height,
          loading: el.loading
        });
      });

      // Capture links
      document.querySelectorAll('a').forEach((el) => {
        data.links.push({
          href: el.href,
          text: el.textContent.trim().substring(0, 100),
          target: el.target,
          hasAriaLabel: !!el.getAttribute('aria-label')
        });
      });

      // Capture buttons
      document.querySelectorAll('button, input[type="submit"], input[type="button"], .btn, [role="button"]').forEach((el) => {
        data.buttons.push({
          tag: el.tagName.toLowerCase(),
          text: el.textContent.trim().substring(0, 100),
          styles: getStyles(el),
          disabled: el.disabled
        });
      });

      // Capture form inputs
      document.querySelectorAll('input, textarea, select').forEach((el) => {
        data.inputs.push({
          type: el.type,
          name: el.name,
          placeholder: el.placeholder,
          required: el.required,
          hasLabel: !!document.querySelector(`label[for="${el.id}"]`)
        });
      });

      // Convert Sets to Arrays for JSON serialization
      data.colors = [...data.colors];
      data.fonts = [...data.fonts];

      return data;
    });
  }

  async analyze() {
    const results = {
      url: this.url,
      timestamp: new Date().toISOString(),
      designSpec: this.designSpec,
      passed: [],
      failed: [],
      warnings: [],
      details: {}
    };

    // Run enabled checkers
    if (this.checks.includes('colors')) {
      const colorChecker = new ColorChecker(this.config);
      const colorResults = await colorChecker.check(this.capturedData, this.designSpec);
      this.mergeResults(results, colorResults, 'colors');
    }

    if (this.checks.includes('typography')) {
      const typographyChecker = new TypographyChecker(this.config);
      const typographyResults = await typographyChecker.check(this.capturedData, this.designSpec);
      this.mergeResults(results, typographyResults, 'typography');
    }

    if (this.checks.includes('spacing')) {
      const spacingChecker = new SpacingChecker(this.config);
      const spacingResults = await spacingChecker.check(this.capturedData, this.designSpec);
      this.mergeResults(results, spacingResults, 'spacing');
    }

    if (this.checks.includes('accessibility')) {
      const accessibilityChecker = new AccessibilityChecker(this.config);
      const accessibilityResults = await accessibilityChecker.check(this.capturedData, this.designSpec);
      this.mergeResults(results, accessibilityResults, 'accessibility');
    }

    if (this.checks.includes('responsive')) {
      const responsiveChecker = new ResponsiveChecker(this.config);
      const responsiveResults = await responsiveChecker.check(this.page, this.capturedData, this.designSpec);
      this.mergeResults(results, responsiveResults, 'responsive');
    }

    if (this.checks.includes('images')) {
      const imageChecker = new ImageChecker(this.config);
      const imageResults = await imageChecker.check(this.capturedData, this.designSpec);
      this.mergeResults(results, imageResults, 'images');
    }

    if (this.checks.includes('links')) {
      const linkChecker = new LinkChecker(this.config);
      const linkResults = await linkChecker.check(this.capturedData);
      this.mergeResults(results, linkResults, 'links');
    }

    if (this.checks.includes('visual') && this.designSpec.referenceScreenshots) {
      const visualChecker = new VisualChecker(this.config);
      const visualResults = await visualChecker.check(
        this.capturedData.screenshots,
        this.designSpec.referenceScreenshots,
        this.outputPath
      );
      this.mergeResults(results, visualResults, 'visual');
    }

    return results;
  }

  mergeResults(mainResults, checkerResults, category) {
    mainResults.passed.push(...(checkerResults.passed || []));
    mainResults.failed.push(...(checkerResults.failed || []));
    mainResults.warnings.push(...(checkerResults.warnings || []));
    mainResults.details[category] = checkerResults;
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
    }
  }
}
