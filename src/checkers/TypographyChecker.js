/**
 * Typography Checker - Compares website typography against design specifications
 */
export class TypographyChecker {
  constructor(config = {}) {
    this.fontSizeTolerance = config.fontSizeTolerance || 2; // px tolerance
    this.lineHeightTolerance = config.lineHeightTolerance || 0.1;
  }

  async check(pageData, designSpec) {
    const results = {
      passed: [],
      failed: [],
      warnings: [],
      summary: '',
      items: []
    };

    const specTypography = designSpec.typography || {};
    const headings = pageData.headings || [];
    
    // Check heading hierarchy
    this.checkHeadingHierarchy(headings, results);
    
    // Check fonts against spec
    if (Object.keys(specTypography).length > 0) {
      this.checkFontSpecs(headings, specTypography, results);
    }
    
    // Check font sizes are reasonable
    this.checkFontSizes(pageData, specTypography, results);
    
    // Check line heights
    this.checkLineHeights(headings, specTypography, results);
    
    // Check font loading
    this.checkFontConsistency(pageData.fonts || [], results);

    results.summary = `Checked ${headings.length} headings and ${pageData.fonts?.length || 0} font families`;
    
    return results;
  }

  checkHeadingHierarchy(headings, results) {
    const hierarchy = { h1: 0, h2: 0, h3: 0, h4: 0, h5: 0, h6: 0 };
    
    headings.forEach(h => {
      hierarchy[h.tag]++;
    });

    // Check for multiple H1s
    if (hierarchy.h1 > 1) {
      results.warnings.push({
        name: 'Multiple H1 Tags',
        message: `Found ${hierarchy.h1} H1 tags. Best practice is to have only one H1 per page.`,
        category: 'typography'
      });
    } else if (hierarchy.h1 === 1) {
      results.passed.push({
        name: 'Single H1 Tag',
        message: 'Page has exactly one H1 tag (best practice)',
        category: 'typography'
      });
    } else if (hierarchy.h1 === 0) {
      results.failed.push({
        name: 'Missing H1 Tag',
        message: 'No H1 tag found. Each page should have an H1.',
        category: 'typography'
      });
    }

    // Check for skipped heading levels
    const levels = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
    let lastUsedLevel = -1;
    
    for (let i = 0; i < levels.length; i++) {
      if (hierarchy[levels[i]] > 0) {
        if (lastUsedLevel !== -1 && i - lastUsedLevel > 1) {
          results.warnings.push({
            name: 'Skipped Heading Level',
            message: `Heading level ${levels[i].toUpperCase()} used without ${levels[i-1].toUpperCase()}. This may affect accessibility.`,
            category: 'typography'
          });
        }
        lastUsedLevel = i;
      }
    }

    if (lastUsedLevel !== -1 && results.warnings.filter(w => w.name === 'Skipped Heading Level').length === 0) {
      results.passed.push({
        name: 'Heading Hierarchy',
        message: 'Heading levels follow proper hierarchy',
        category: 'typography'
      });
    }
  }

  checkFontSpecs(headings, specTypography, results) {
    // Check H1 against heading spec
    const h1Elements = headings.filter(h => h.tag === 'h1');
    const headingSpec = specTypography.heading || specTypography.h1;
    
    if (headingSpec && h1Elements.length > 0) {
      h1Elements.forEach((h1, index) => {
        const fontSize = parseFloat(h1.styles?.fontSize);
        const specFontSize = headingSpec.fontSize;
        
        if (specFontSize) {
          const diff = Math.abs(fontSize - specFontSize);
          if (diff <= this.fontSizeTolerance) {
            results.passed.push({
              name: `H1 Font Size ${index > 0 ? `(#${index + 1})` : ''}`,
              message: `H1 font size ${fontSize}px matches spec (${specFontSize}px)`,
              category: 'typography'
            });
          } else {
            results.failed.push({
              name: `H1 Font Size ${index > 0 ? `(#${index + 1})` : ''}`,
              message: `H1 font size ${fontSize}px differs from spec (${specFontSize}px)`,
              category: 'typography',
              details: { actual: fontSize, expected: specFontSize, difference: diff }
            });
          }
        }

        // Check font family
        if (headingSpec.fontFamily) {
          const actualFont = h1.styles?.fontFamily?.toLowerCase() || '';
          const specFont = headingSpec.fontFamily.toLowerCase();
          
          if (actualFont.includes(specFont.split(',')[0].trim().replace(/['"]/g, ''))) {
            results.passed.push({
              name: `H1 Font Family ${index > 0 ? `(#${index + 1})` : ''}`,
              message: `H1 uses correct font family`,
              category: 'typography'
            });
          } else {
            results.failed.push({
              name: `H1 Font Family ${index > 0 ? `(#${index + 1})` : ''}`,
              message: `H1 font family doesn't match spec`,
              category: 'typography',
              details: { actual: h1.styles?.fontFamily, expected: headingSpec.fontFamily }
            });
          }
        }
      });
    }

    // Check body text spec
    const bodySpec = specTypography.body;
    if (bodySpec) {
      const minSize = bodySpec.fontSize || bodySpec.minFontSize || 14;
      const maxSize = bodySpec.maxFontSize || 20;
      
      results.items.push({
        name: 'Body Text Spec',
        status: `Expected ${minSize}px - ${maxSize}px`
      });
    }
  }

  checkFontSizes(pageData, specTypography, results) {
    const headings = pageData.headings || [];
    
    // Check that font sizes decrease with heading level
    const avgSizes = {};
    ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].forEach(tag => {
      const tagHeadings = headings.filter(h => h.tag === tag);
      if (tagHeadings.length > 0) {
        const sizes = tagHeadings.map(h => parseFloat(h.styles?.fontSize) || 0);
        avgSizes[tag] = sizes.reduce((a, b) => a + b, 0) / sizes.length;
      }
    });

    const orderedTags = Object.keys(avgSizes).sort();
    let sizeOrderCorrect = true;
    
    for (let i = 1; i < orderedTags.length; i++) {
      if (avgSizes[orderedTags[i]] >= avgSizes[orderedTags[i-1]]) {
        sizeOrderCorrect = false;
        results.warnings.push({
          name: 'Heading Size Order',
          message: `${orderedTags[i].toUpperCase()} (${avgSizes[orderedTags[i]].toFixed(1)}px) is not smaller than ${orderedTags[i-1].toUpperCase()} (${avgSizes[orderedTags[i-1]].toFixed(1)}px)`,
          category: 'typography'
        });
      }
    }

    if (sizeOrderCorrect && orderedTags.length > 1) {
      results.passed.push({
        name: 'Heading Size Hierarchy',
        message: 'Heading sizes decrease appropriately with level',
        category: 'typography'
      });
    }

    // Check minimum font sizes
    const minAllowedSize = specTypography.body?.minFontSize || 12;
    headings.forEach(h => {
      const size = parseFloat(h.styles?.fontSize);
      if (size < minAllowedSize) {
        results.warnings.push({
          name: 'Small Font Size',
          message: `${h.tag.toUpperCase()} "${h.text.substring(0, 20)}..." has small font size (${size}px)`,
          category: 'typography'
        });
      }
    });
  }

  checkLineHeights(headings, specTypography, results) {
    headings.forEach(heading => {
      const lineHeight = heading.styles?.lineHeight;
      const fontSize = parseFloat(heading.styles?.fontSize);
      
      if (lineHeight && fontSize) {
        let ratio;
        if (lineHeight.endsWith('px')) {
          ratio = parseFloat(lineHeight) / fontSize;
        } else if (!isNaN(parseFloat(lineHeight))) {
          ratio = parseFloat(lineHeight);
        }
        
        if (ratio) {
          // Good line-height is typically between 1.2 and 1.8
          if (ratio < 1.1) {
            results.warnings.push({
              name: 'Tight Line Height',
              message: `${heading.tag.toUpperCase()} "${heading.text.substring(0, 20)}..." has tight line-height (${ratio.toFixed(2)})`,
              category: 'typography'
            });
          } else if (ratio > 2.5) {
            results.warnings.push({
              name: 'Loose Line Height',
              message: `${heading.tag.toUpperCase()} "${heading.text.substring(0, 20)}..." has very loose line-height (${ratio.toFixed(2)})`,
              category: 'typography'
            });
          }
        }
      }
    });
  }

  checkFontConsistency(fonts, results) {
    // Filter out generic font families and system fonts
    const customFonts = fonts.filter(f => {
      const lower = f.toLowerCase();
      return !lower.includes('serif') && 
             !lower.includes('sans') && 
             !lower.includes('monospace') &&
             !lower.includes('system') &&
             !lower.includes('arial') &&
             !lower.includes('helvetica') &&
             !lower.includes('times');
    });

    if (customFonts.length > 5) {
      results.warnings.push({
        name: 'Too Many Fonts',
        message: `${customFonts.length} different font families detected. Consider limiting to 2-3 for consistency.`,
        category: 'typography'
      });
    } else if (customFonts.length <= 3) {
      results.passed.push({
        name: 'Font Consistency',
        message: `Using ${customFonts.length || fonts.length} font families (good practice)`,
        category: 'typography'
      });
    }
  }
}
