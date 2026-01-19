/**
 * Accessibility Checker - Checks website accessibility compliance
 */
export class AccessibilityChecker {
  constructor(config = {}) {
    this.minContrastRatio = config.minContrastRatio || 4.5;
    this.minTouchTargetSize = config.minTouchTargetSize || 44;
  }

  async check(pageData, designSpec) {
    const results = {
      passed: [],
      failed: [],
      warnings: [],
      summary: '',
      items: []
    };

    // Check images for alt text
    this.checkImageAltText(pageData.images || [], results);
    
    // Check links for accessibility
    this.checkLinkAccessibility(pageData.links || [], results);
    
    // Check form inputs
    this.checkFormAccessibility(pageData.inputs || [], results);
    
    // Check buttons
    this.checkButtonAccessibility(pageData.buttons || [], results);
    
    // Check heading structure
    this.checkHeadingAccessibility(pageData.headings || [], results);
    
    // Check for ARIA landmarks (basic)
    this.checkAriaUsage(pageData, results);

    const totalChecks = results.passed.length + results.failed.length;
    const passRate = totalChecks > 0 ? Math.round((results.passed.length / totalChecks) * 100) : 0;
    results.summary = `Accessibility: ${passRate}% pass rate (${results.passed.length}/${totalChecks} checks)`;
    
    return results;
  }

  checkImageAltText(images, results) {
    if (images.length === 0) {
      results.items.push({
        name: 'Images',
        status: 'No images found on page'
      });
      return;
    }

    let withAlt = 0;
    let withoutAlt = 0;
    let decorativeImages = [];

    images.forEach((img, index) => {
      if (img.alt && img.alt.trim().length > 0) {
        withAlt++;
        
        // Check for poor alt text patterns
        const altLower = img.alt.toLowerCase();
        if (altLower.includes('image') || altLower.includes('picture') || altLower.includes('photo')) {
          results.warnings.push({
            name: 'Generic Alt Text',
            message: `Image ${index + 1} has generic alt text: "${img.alt.substring(0, 50)}"`,
            category: 'accessibility'
          });
        }
        
        // Check for filename as alt text
        if (altLower.match(/\.(jpg|jpeg|png|gif|svg|webp)$/)) {
          results.failed.push({
            name: 'Filename as Alt Text',
            message: `Image ${index + 1} uses filename as alt text: "${img.alt}"`,
            category: 'accessibility'
          });
        }
      } else if (img.alt === '') {
        // Empty alt is valid for decorative images
        decorativeImages.push(img.src);
      } else {
        withoutAlt++;
        results.failed.push({
          name: 'Missing Alt Text',
          message: `Image missing alt attribute: ${img.src?.substring(0, 50)}...`,
          category: 'accessibility',
          details: { src: img.src }
        });
      }
    });

    if (withoutAlt === 0) {
      results.passed.push({
        name: 'Image Alt Text',
        message: `All ${images.length} images have alt attributes`,
        category: 'accessibility'
      });
    }

    if (decorativeImages.length > 0) {
      results.items.push({
        name: 'Decorative Images',
        status: `${decorativeImages.length} images marked as decorative (empty alt)`
      });
    }
  }

  checkLinkAccessibility(links, results) {
    if (links.length === 0) return;

    let genericLinks = 0;
    let accessibleLinks = 0;
    let emptyLinks = 0;

    const genericTexts = ['click here', 'read more', 'learn more', 'here', 'more', 'link'];

    links.forEach((link, index) => {
      const text = link.text?.trim().toLowerCase();
      
      if (!text && !link.hasAriaLabel) {
        emptyLinks++;
        results.failed.push({
          name: 'Empty Link',
          message: `Link ${index + 1} has no accessible text`,
          category: 'accessibility',
          details: { href: link.href }
        });
      } else if (genericTexts.includes(text) && !link.hasAriaLabel) {
        genericLinks++;
        results.warnings.push({
          name: 'Generic Link Text',
          message: `Link "${text}" is not descriptive`,
          category: 'accessibility',
          details: { href: link.href }
        });
      } else {
        accessibleLinks++;
      }
    });

    if (emptyLinks === 0 && genericLinks === 0) {
      results.passed.push({
        name: 'Link Accessibility',
        message: `All ${links.length} links have descriptive text`,
        category: 'accessibility'
      });
    } else if (emptyLinks === 0) {
      results.passed.push({
        name: 'Link Text Present',
        message: `All links have text content`,
        category: 'accessibility'
      });
    }

    // Check for links opening in new tabs
    const newTabLinks = links.filter(l => l.target === '_blank');
    if (newTabLinks.length > 0) {
      results.warnings.push({
        name: 'Links Opening in New Tab',
        message: `${newTabLinks.length} links open in new tab. Consider warning users.`,
        category: 'accessibility'
      });
    }
  }

  checkFormAccessibility(inputs, results) {
    if (inputs.length === 0) return;

    let withLabels = 0;
    let withoutLabels = 0;

    inputs.forEach((input, index) => {
      // Skip hidden and submit inputs
      if (input.type === 'hidden' || input.type === 'submit' || input.type === 'button') {
        return;
      }

      if (input.hasLabel || input.placeholder) {
        withLabels++;
        
        // Placeholder should not be the only label
        if (!input.hasLabel && input.placeholder) {
          results.warnings.push({
            name: 'Placeholder as Label',
            message: `Input "${input.name || input.type}" uses placeholder instead of label`,
            category: 'accessibility'
          });
        }
      } else {
        withoutLabels++;
        results.failed.push({
          name: 'Missing Input Label',
          message: `Input "${input.name || input.type}" has no associated label`,
          category: 'accessibility'
        });
      }

      // Check required fields
      if (input.required && !input.hasLabel) {
        results.failed.push({
          name: 'Required Field Without Label',
          message: `Required field "${input.name || input.type}" needs a label`,
          category: 'accessibility'
        });
      }
    });

    if (withoutLabels === 0 && inputs.length > 0) {
      results.passed.push({
        name: 'Form Labels',
        message: 'All form inputs have labels or placeholders',
        category: 'accessibility'
      });
    }
  }

  checkButtonAccessibility(buttons, results) {
    if (buttons.length === 0) return;

    let accessibleButtons = 0;
    let inaccessibleButtons = 0;

    buttons.forEach((btn, index) => {
      const text = btn.text?.trim();
      
      if (!text) {
        inaccessibleButtons++;
        results.failed.push({
          name: 'Button Without Text',
          message: `Button ${index + 1} has no accessible text`,
          category: 'accessibility'
        });
      } else {
        accessibleButtons++;
      }
    });

    if (inaccessibleButtons === 0) {
      results.passed.push({
        name: 'Button Accessibility',
        message: `All ${buttons.length} buttons have accessible text`,
        category: 'accessibility'
      });
    }

    // Check for disabled buttons
    const disabledButtons = buttons.filter(b => b.disabled);
    if (disabledButtons.length > 0) {
      results.items.push({
        name: 'Disabled Buttons',
        status: `${disabledButtons.length} button(s) are disabled`
      });
    }
  }

  checkHeadingAccessibility(headings, results) {
    if (headings.length === 0) {
      results.warnings.push({
        name: 'No Headings',
        message: 'Page has no headings. Headings help screen reader users navigate.',
        category: 'accessibility'
      });
      return;
    }

    // Check for empty headings
    const emptyHeadings = headings.filter(h => !h.text?.trim());
    if (emptyHeadings.length > 0) {
      results.failed.push({
        name: 'Empty Headings',
        message: `${emptyHeadings.length} heading(s) have no text content`,
        category: 'accessibility'
      });
    } else {
      results.passed.push({
        name: 'Heading Content',
        message: 'All headings have text content',
        category: 'accessibility'
      });
    }

    // Check heading length (too long headings are hard to scan)
    const longHeadings = headings.filter(h => h.text?.length > 100);
    if (longHeadings.length > 0) {
      results.warnings.push({
        name: 'Long Headings',
        message: `${longHeadings.length} heading(s) exceed 100 characters`,
        category: 'accessibility'
      });
    }
  }

  checkAriaUsage(pageData, results) {
    // Note: Full ARIA checking would require additional DOM data
    // This is a basic check based on available data
    
    const hasAriaOnLinks = (pageData.links || []).some(l => l.hasAriaLabel);
    
    if (hasAriaOnLinks) {
      results.passed.push({
        name: 'ARIA Labels',
        message: 'Some elements use ARIA labels for accessibility',
        category: 'accessibility'
      });
    }

    results.items.push({
      name: 'ARIA Audit',
      status: 'Basic ARIA check completed. Consider using axe-core for comprehensive audit.'
    });
  }
}
