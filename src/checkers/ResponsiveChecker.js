/**
 * Responsive Checker - Tests website responsiveness across viewports
 */
export class ResponsiveChecker {
  constructor(config = {}) {
    this.viewports = config.viewports || [
      { name: 'mobile', width: 375, height: 812 },
      { name: 'tablet', width: 768, height: 1024 },
      { name: 'desktop', width: 1440, height: 900 }
    ];
  }

  async check(page, pageData, designSpec) {
    const results = {
      passed: [],
      failed: [],
      warnings: [],
      summary: '',
      items: [],
      viewportResults: {}
    };

    // Check each viewport
    for (const viewport of this.viewports) {
      const viewportResult = await this.checkViewport(page, viewport);
      results.viewportResults[viewport.name] = viewportResult;
      
      // Merge results
      viewportResult.passed.forEach(p => {
        results.passed.push({ ...p, viewport: viewport.name });
      });
      viewportResult.failed.forEach(f => {
        results.failed.push({ ...f, viewport: viewport.name });
      });
      viewportResult.warnings.forEach(w => {
        results.warnings.push({ ...w, viewport: viewport.name });
      });
    }

    // Check for breakpoint consistency
    this.checkBreakpointConsistency(results);

    results.summary = `Tested ${this.viewports.length} viewports`;
    
    return results;
  }

  async checkViewport(page, viewport) {
    const result = {
      passed: [],
      failed: [],
      warnings: [],
      metrics: {}
    };

    await page.setViewport({ 
      width: viewport.width, 
      height: viewport.height 
    });
    
    // Wait for any responsive adjustments
    await page.waitForTimeout(500);

    // Check for horizontal scroll (overflow)
    const hasHorizontalScroll = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });

    if (hasHorizontalScroll) {
      result.failed.push({
        name: 'Horizontal Overflow',
        message: `Page has horizontal scroll at ${viewport.width}px width`,
        category: 'responsive'
      });
    } else {
      result.passed.push({
        name: 'No Horizontal Overflow',
        message: `No horizontal scroll at ${viewport.width}px`,
        category: 'responsive'
      });
    }

    // Check for overlapping elements (basic check)
    const overlappingElements = await page.evaluate(() => {
      const elements = document.querySelectorAll('*');
      const overlaps = [];
      
      elements.forEach(el => {
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        
        // Check if element extends beyond viewport
        if (rect.right > window.innerWidth && 
            style.position !== 'fixed' && 
            style.position !== 'absolute' &&
            style.overflow !== 'hidden') {
          if (rect.width > 50) { // Ignore small elements
            overlaps.push({
              tag: el.tagName,
              className: el.className,
              width: rect.width,
              right: rect.right
            });
          }
        }
      });
      
      return overlaps.slice(0, 5); // Limit to 5
    });

    if (overlappingElements.length > 0) {
      result.warnings.push({
        name: 'Elements Extending Beyond Viewport',
        message: `${overlappingElements.length} element(s) extend beyond viewport`,
        category: 'responsive',
        details: overlappingElements
      });
    }

    // Check touch target sizes on mobile
    if (viewport.width <= 480) {
      const smallTouchTargets = await page.evaluate(() => {
        const interactiveElements = document.querySelectorAll('a, button, input, select, textarea, [role="button"]');
        const small = [];
        
        interactiveElements.forEach(el => {
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            if (rect.width < 44 || rect.height < 44) {
              small.push({
                tag: el.tagName,
                text: el.textContent?.trim().substring(0, 30),
                width: Math.round(rect.width),
                height: Math.round(rect.height)
              });
            }
          }
        });
        
        return small.slice(0, 10);
      });

      if (smallTouchTargets.length > 0) {
        result.warnings.push({
          name: 'Small Touch Targets',
          message: `${smallTouchTargets.length} interactive element(s) may be too small for touch (< 44px)`,
          category: 'responsive',
          details: smallTouchTargets
        });
      } else {
        result.passed.push({
          name: 'Touch Target Sizes',
          message: 'All interactive elements have adequate touch target size',
          category: 'responsive'
        });
      }
    }

    // Check font sizes on mobile
    if (viewport.width <= 480) {
      const smallFonts = await page.evaluate(() => {
        const textElements = document.querySelectorAll('p, span, a, li, td, th, label');
        let smallCount = 0;
        
        textElements.forEach(el => {
          const style = window.getComputedStyle(el);
          const fontSize = parseFloat(style.fontSize);
          if (fontSize < 12 && el.textContent?.trim().length > 0) {
            smallCount++;
          }
        });
        
        return smallCount;
      });

      if (smallFonts > 0) {
        result.warnings.push({
          name: 'Small Text on Mobile',
          message: `${smallFonts} element(s) have font size < 12px on mobile`,
          category: 'responsive'
        });
      } else {
        result.passed.push({
          name: 'Mobile Text Size',
          message: 'All text is readable size on mobile',
          category: 'responsive'
        });
      }
    }

    // Check for hidden elements
    result.metrics = await page.evaluate(() => {
      const hidden = document.querySelectorAll('[style*="display: none"], .hidden, .d-none');
      const visible = document.querySelectorAll('*:not([style*="display: none"])');
      
      return {
        hiddenElements: hidden.length,
        visibleElements: visible.length
      };
    });

    return result;
  }

  checkBreakpointConsistency(results) {
    // Check if issues appear at specific breakpoints
    const viewportIssues = {};
    
    results.failed.forEach(issue => {
      if (issue.viewport) {
        viewportIssues[issue.viewport] = (viewportIssues[issue.viewport] || 0) + 1;
      }
    });

    // Identify problematic viewports
    Object.entries(viewportIssues).forEach(([viewport, count]) => {
      if (count >= 3) {
        results.warnings.push({
          name: 'Viewport Issues',
          message: `${viewport} viewport has ${count} issues. Consider reviewing responsive styles.`,
          category: 'responsive'
        });
      }
    });

    // Add summary items
    this.viewports.forEach(vp => {
      const vpResults = results.viewportResults[vp.name];
      if (vpResults) {
        results.items.push({
          name: `${vp.name} (${vp.width}x${vp.height})`,
          status: `${vpResults.passed.length} passed, ${vpResults.failed.length} failed`
        });
      }
    });
  }
}
