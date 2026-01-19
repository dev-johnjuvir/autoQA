/**
 * Color Checker - Compares website colors against design specifications
 */
export class ColorChecker {
  constructor(config = {}) {
    this.tolerance = config.colorTolerance || 10; // Delta E tolerance
  }

  async check(pageData, designSpec) {
    const results = {
      passed: [],
      failed: [],
      warnings: [],
      summary: '',
      items: []
    };

    const websiteColors = pageData.colors || [];
    const specColors = designSpec.colors || {};

    // If design spec has colors defined, check for matches
    if (Object.keys(specColors).length > 0) {
      for (const [name, colorSpec] of Object.entries(specColors)) {
        const targetHex = typeof colorSpec === 'string' ? colorSpec : colorSpec.hex;
        const found = this.findColorMatch(targetHex, websiteColors);
        
        if (found) {
          results.passed.push({
            name: `Color: ${name}`,
            message: `Color ${targetHex} found on website`,
            category: 'colors'
          });
        } else {
          // Find closest match
          const closest = this.findClosestColor(targetHex, websiteColors);
          results.failed.push({
            name: `Color: ${name}`,
            message: `Expected color ${targetHex} not found on website`,
            category: 'colors',
            details: {
              expected: targetHex,
              closest: closest?.color,
              difference: closest?.difference
            }
          });
        }
      }
    }

    // Check for color consistency
    const colorGroups = this.groupSimilarColors(websiteColors);
    if (colorGroups.length > 15) {
      results.warnings.push({
        name: 'Color Consistency',
        message: `Website uses ${colorGroups.length} distinct color groups. Consider consolidating for consistency.`,
        category: 'colors'
      });
    }

    // Check for sufficient contrast (basic check)
    const contrastIssues = this.checkBasicContrast(pageData);
    contrastIssues.forEach(issue => {
      results.warnings.push({
        name: 'Color Contrast',
        message: issue,
        category: 'colors'
      });
    });

    results.summary = `Found ${websiteColors.length} colors, ${results.passed.length} matched design spec`;
    
    return results;
  }

  findColorMatch(targetHex, colors) {
    const targetRgb = this.hexToRgb(targetHex);
    if (!targetRgb) return false;

    return colors.some(color => {
      const rgb = this.parseColor(color);
      if (!rgb) return false;
      
      const deltaE = this.calculateDeltaE(targetRgb, rgb);
      return deltaE <= this.tolerance;
    });
  }

  findClosestColor(targetHex, colors) {
    const targetRgb = this.hexToRgb(targetHex);
    if (!targetRgb) return null;

    let closest = null;
    let minDelta = Infinity;

    colors.forEach(color => {
      const rgb = this.parseColor(color);
      if (!rgb) return;
      
      const deltaE = this.calculateDeltaE(targetRgb, rgb);
      if (deltaE < minDelta) {
        minDelta = deltaE;
        closest = { color, difference: Math.round(deltaE) };
      }
    });

    return closest;
  }

  groupSimilarColors(colors) {
    const groups = [];
    const processed = new Set();

    colors.forEach(color => {
      if (processed.has(color)) return;
      
      const rgb = this.parseColor(color);
      if (!rgb) return;

      const group = [color];
      processed.add(color);

      colors.forEach(otherColor => {
        if (processed.has(otherColor)) return;
        
        const otherRgb = this.parseColor(otherColor);
        if (!otherRgb) return;
        
        if (this.calculateDeltaE(rgb, otherRgb) <= 5) {
          group.push(otherColor);
          processed.add(otherColor);
        }
      });

      groups.push(group);
    });

    return groups;
  }

  checkBasicContrast(pageData) {
    const issues = [];
    
    // Check headings and buttons for potential contrast issues
    pageData.headings?.forEach((heading, index) => {
      const textColor = this.parseColor(heading.styles?.color);
      const bgColor = this.parseColor(heading.styles?.backgroundColor);
      
      if (textColor && bgColor) {
        const contrast = this.calculateContrastRatio(textColor, bgColor);
        if (contrast < 4.5) {
          issues.push(`Heading "${heading.text.substring(0, 30)}..." may have low contrast (${contrast.toFixed(2)}:1)`);
        }
      }
    });

    return issues;
  }

  hexToRgb(hex) {
    if (!hex || typeof hex !== 'string') return null;
    
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : null;
  }

  parseColor(colorString) {
    if (!colorString || typeof colorString !== 'string') return null;
    
    // Handle hex
    if (colorString.startsWith('#')) {
      return this.hexToRgb(colorString);
    }
    
    // Handle rgb/rgba
    const rgbMatch = colorString.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (rgbMatch) {
      return {
        r: parseInt(rgbMatch[1]),
        g: parseInt(rgbMatch[2]),
        b: parseInt(rgbMatch[3])
      };
    }
    
    return null;
  }

  /**
   * Calculate Delta E (CIE76) color difference
   */
  calculateDeltaE(color1, color2) {
    const lab1 = this.rgbToLab(color1);
    const lab2 = this.rgbToLab(color2);
    
    return Math.sqrt(
      Math.pow(lab2.l - lab1.l, 2) +
      Math.pow(lab2.a - lab1.a, 2) +
      Math.pow(lab2.b - lab1.b, 2)
    );
  }

  rgbToLab(rgb) {
    // Convert RGB to XYZ
    let r = rgb.r / 255;
    let g = rgb.g / 255;
    let b = rgb.b / 255;

    r = r > 0.04045 ? Math.pow((r + 0.055) / 1.055, 2.4) : r / 12.92;
    g = g > 0.04045 ? Math.pow((g + 0.055) / 1.055, 2.4) : g / 12.92;
    b = b > 0.04045 ? Math.pow((b + 0.055) / 1.055, 2.4) : b / 12.92;

    const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
    const y = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 1.00000;
    const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;

    // Convert XYZ to Lab
    const fx = x > 0.008856 ? Math.pow(x, 1/3) : (7.787 * x) + 16/116;
    const fy = y > 0.008856 ? Math.pow(y, 1/3) : (7.787 * y) + 16/116;
    const fz = z > 0.008856 ? Math.pow(z, 1/3) : (7.787 * z) + 16/116;

    return {
      l: (116 * fy) - 16,
      a: 500 * (fx - fy),
      b: 200 * (fy - fz)
    };
  }

  calculateContrastRatio(color1, color2) {
    const l1 = this.getRelativeLuminance(color1);
    const l2 = this.getRelativeLuminance(color2);
    
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    
    return (lighter + 0.05) / (darker + 0.05);
  }

  getRelativeLuminance(rgb) {
    const [r, g, b] = [rgb.r, rgb.g, rgb.b].map(v => {
      v = v / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
}
