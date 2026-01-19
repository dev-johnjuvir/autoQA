/**
 * Spacing Checker - Compares website spacing against design specifications
 */
export class SpacingChecker {
  constructor(config = {}) {
    this.tolerance = config.spacingTolerance || 5; // px tolerance
    this.baseUnit = config.baseUnit || 8; // Default 8px grid
  }

  async check(pageData, designSpec) {
    const results = {
      passed: [],
      failed: [],
      warnings: [],
      summary: '',
      items: []
    };

    const specSpacing = designSpec.spacing || {};
    
    // Check if base unit is specified
    if (specSpacing.baseUnit) {
      this.baseUnit = specSpacing.baseUnit;
    }

    // Check heading spacing
    this.checkHeadingSpacing(pageData.headings || [], results);
    
    // Check button padding
    this.checkButtonSpacing(pageData.buttons || [], specSpacing, results);
    
    // Check consistent spacing patterns
    this.checkSpacingConsistency(pageData, results);
    
    // Check container width
    if (specSpacing.containerMaxWidth) {
      this.checkContainerWidth(pageData, specSpacing, results);
    }

    results.summary = `Checked spacing with ${this.baseUnit}px base unit`;
    
    return results;
  }

  checkHeadingSpacing(headings, results) {
    headings.forEach(heading => {
      const margin = this.parseSpacing(heading.styles?.margin);
      const padding = this.parseSpacing(heading.styles?.padding);
      
      // Check for adequate spacing above headings
      if (margin.top < 8 && heading.tag !== 'h1') {
        results.warnings.push({
          name: 'Heading Margin Top',
          message: `${heading.tag.toUpperCase()} "${heading.text.substring(0, 20)}..." has minimal top margin (${margin.top}px)`,
          category: 'spacing'
        });
      }
      
      // Check if spacing follows grid
      const totalVertical = margin.top + margin.bottom;
      if (totalVertical > 0 && !this.followsGrid(totalVertical)) {
        results.items.push({
          name: `${heading.tag.toUpperCase()} Spacing`,
          status: `${totalVertical}px (not aligned to ${this.baseUnit}px grid)`
        });
      }
    });

    if (headings.length > 0 && results.warnings.filter(w => w.name.includes('Heading')).length === 0) {
      results.passed.push({
        name: 'Heading Spacing',
        message: 'Headings have adequate spacing',
        category: 'spacing'
      });
    }
  }

  checkButtonSpacing(buttons, specSpacing, results) {
    if (buttons.length === 0) return;

    const buttonPaddings = buttons.map(btn => {
      return this.parseSpacing(btn.styles?.padding);
    });

    // Check for consistent button padding
    const horizontalPaddings = buttonPaddings.map(p => p.left + p.right);
    const verticalPaddings = buttonPaddings.map(p => p.top + p.bottom);
    
    const uniqueHorizontal = [...new Set(horizontalPaddings.map(p => Math.round(p / 4) * 4))];
    const uniqueVertical = [...new Set(verticalPaddings.map(p => Math.round(p / 4) * 4))];

    if (uniqueHorizontal.length <= 3) {
      results.passed.push({
        name: 'Button Padding Consistency',
        message: `Buttons use ${uniqueHorizontal.length} horizontal padding value(s)`,
        category: 'spacing'
      });
    } else {
      results.warnings.push({
        name: 'Button Padding Inconsistency',
        message: `Buttons use ${uniqueHorizontal.length} different horizontal padding values`,
        category: 'spacing'
      });
    }

    // Check minimum touch target size
    buttons.forEach((btn, index) => {
      const padding = buttonPaddings[index];
      const minTouchTarget = specSpacing.minTouchTarget || 44;
      
      const estimatedHeight = (padding.top + padding.bottom) + 20; // Rough estimate with text
      if (estimatedHeight < minTouchTarget) {
        results.warnings.push({
          name: 'Touch Target Size',
          message: `Button "${btn.text.substring(0, 20)}..." may be too small for touch (estimated ${estimatedHeight}px height)`,
          category: 'spacing'
        });
      }
    });
  }

  checkSpacingConsistency(pageData, results) {
    // Collect all margin and padding values
    const allSpacings = [];
    
    [...(pageData.headings || []), ...(pageData.buttons || [])].forEach(el => {
      const margin = this.parseSpacing(el.styles?.margin);
      const padding = this.parseSpacing(el.styles?.padding);
      
      allSpacings.push(margin.top, margin.right, margin.bottom, margin.left);
      allSpacings.push(padding.top, padding.right, padding.bottom, padding.left);
    });

    // Filter out zeros and check grid alignment
    const nonZeroSpacings = allSpacings.filter(s => s > 0);
    const gridAligned = nonZeroSpacings.filter(s => this.followsGrid(s));
    
    if (nonZeroSpacings.length > 0) {
      const alignmentRate = (gridAligned.length / nonZeroSpacings.length) * 100;
      
      if (alignmentRate >= 80) {
        results.passed.push({
          name: 'Grid Alignment',
          message: `${alignmentRate.toFixed(0)}% of spacing values follow ${this.baseUnit}px grid`,
          category: 'spacing'
        });
      } else if (alignmentRate >= 50) {
        results.warnings.push({
          name: 'Grid Alignment',
          message: `Only ${alignmentRate.toFixed(0)}% of spacing values follow ${this.baseUnit}px grid`,
          category: 'spacing'
        });
      } else {
        results.failed.push({
          name: 'Grid Alignment',
          message: `Only ${alignmentRate.toFixed(0)}% of spacing values follow ${this.baseUnit}px grid. Consider using consistent spacing.`,
          category: 'spacing'
        });
      }
    }
  }

  checkContainerWidth(pageData, specSpacing, results) {
    // This would require additional page data about container elements
    // For now, just note the expected max width
    results.items.push({
      name: 'Container Max Width',
      status: `Expected max-width: ${specSpacing.containerMaxWidth}px`
    });
  }

  parseSpacing(spacingString) {
    const result = { top: 0, right: 0, bottom: 0, left: 0 };
    
    if (!spacingString || typeof spacingString !== 'string') {
      return result;
    }

    // Parse "10px 20px 10px 20px" or "10px 20px" or "10px"
    const values = spacingString.match(/(\d+(?:\.\d+)?)/g)?.map(Number) || [];
    
    if (values.length === 1) {
      result.top = result.right = result.bottom = result.left = values[0];
    } else if (values.length === 2) {
      result.top = result.bottom = values[0];
      result.right = result.left = values[1];
    } else if (values.length === 4) {
      result.top = values[0];
      result.right = values[1];
      result.bottom = values[2];
      result.left = values[3];
    }

    return result;
  }

  followsGrid(value) {
    return value % this.baseUnit === 0 || 
           Math.abs(value % this.baseUnit) <= 1 ||
           Math.abs(value % this.baseUnit - this.baseUnit) <= 1;
  }
}
