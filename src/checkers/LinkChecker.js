/**
 * Link Checker - Validates links on the website
 */
export class LinkChecker {
  constructor(config = {}) {
    this.timeout = config.linkTimeout || 5000;
    this.checkExternal = config.checkExternalLinks !== false;
  }

  async check(pageData) {
    const results = {
      passed: [],
      failed: [],
      warnings: [],
      summary: '',
      items: []
    };

    const links = pageData.links || [];
    
    if (links.length === 0) {
      results.items.push({
        name: 'Links',
        status: 'No links found on page'
      });
      results.summary = 'No links to check';
      return results;
    }

    // Categorize links
    const { internal, external, mailto, tel, anchor, javascript } = this.categorizeLinks(links, pageData.url);

    // Report link categories
    results.items.push({
      name: 'Internal Links',
      status: `${internal.length} found`
    });
    results.items.push({
      name: 'External Links',
      status: `${external.length} found`
    });

    // Check for common link issues
    this.checkLinkPatterns(links, results);

    // Check anchor links
    this.checkAnchorLinks(anchor, results);

    // Check mailto links
    this.checkMailtoLinks(mailto, results);

    // Check tel links
    this.checkTelLinks(tel, results);

    // Check for javascript: links
    if (javascript.length > 0) {
      results.warnings.push({
        name: 'JavaScript Links',
        message: `${javascript.length} links use javascript: protocol. Consider using buttons instead.`,
        category: 'links'
      });
    }

    // Check for empty href
    const emptyHref = links.filter(l => !l.href || l.href === '#' || l.href.trim() === '');
    if (emptyHref.length > 0) {
      results.warnings.push({
        name: 'Empty Links',
        message: `${emptyHref.length} links have empty or '#' href`,
        category: 'links'
      });
    }

    // Summary
    const totalIssues = results.failed.length + results.warnings.length;
    if (totalIssues === 0) {
      results.passed.push({
        name: 'Link Structure',
        message: `All ${links.length} links have valid structure`,
        category: 'links'
      });
    }

    results.summary = `Analyzed ${links.length} links (${internal.length} internal, ${external.length} external)`;
    
    return results;
  }

  categorizeLinks(links, baseUrl) {
    const result = {
      internal: [],
      external: [],
      mailto: [],
      tel: [],
      anchor: [],
      javascript: []
    };

    let baseDomain = '';
    try {
      baseDomain = new URL(baseUrl).hostname;
    } catch (e) {
      // Invalid base URL
    }

    links.forEach(link => {
      const href = link.href || '';
      
      if (href.startsWith('mailto:')) {
        result.mailto.push(link);
      } else if (href.startsWith('tel:')) {
        result.tel.push(link);
      } else if (href.startsWith('javascript:')) {
        result.javascript.push(link);
      } else if (href.startsWith('#')) {
        result.anchor.push(link);
      } else {
        try {
          const linkDomain = new URL(href).hostname;
          if (linkDomain === baseDomain || href.startsWith('/')) {
            result.internal.push(link);
          } else {
            result.external.push(link);
          }
        } catch (e) {
          // Relative link or invalid URL
          if (href && !href.startsWith('http')) {
            result.internal.push(link);
          }
        }
      }
    });

    return result;
  }

  checkLinkPatterns(links, results) {
    // Check for duplicate links
    const hrefCounts = {};
    links.forEach(link => {
      const href = link.href?.toLowerCase();
      if (href) {
        hrefCounts[href] = (hrefCounts[href] || 0) + 1;
      }
    });

    const duplicates = Object.entries(hrefCounts)
      .filter(([_, count]) => count > 5)
      .map(([href, count]) => ({ href: href.substring(0, 50), count }));

    if (duplicates.length > 0) {
      results.warnings.push({
        name: 'Repeated Links',
        message: `Some links appear many times (may be intentional for navigation)`,
        category: 'links',
        details: duplicates
      });
    }

    // Check for links with target="_blank" but no rel="noopener"
    const insecureBlankLinks = links.filter(l => 
      l.target === '_blank' && 
      !l.rel?.includes('noopener') && 
      !l.rel?.includes('noreferrer')
    );

    if (insecureBlankLinks.length > 0) {
      results.warnings.push({
        name: 'Security: External Links',
        message: `${insecureBlankLinks.length} external links may need rel="noopener noreferrer"`,
        category: 'links'
      });
    }

    // Check for links to common problematic destinations
    const problematicPatterns = [
      { pattern: /example\.com/i, message: 'Example.com placeholder link' },
      { pattern: /localhost/i, message: 'Localhost link' },
      { pattern: /127\.0\.0\.1/i, message: 'Localhost IP link' },
      { pattern: /\.local\//i, message: 'Local domain link' }
    ];

    links.forEach(link => {
      problematicPatterns.forEach(({ pattern, message }) => {
        if (pattern.test(link.href)) {
          results.failed.push({
            name: 'Invalid Link Destination',
            message: `${message}: ${link.href}`,
            category: 'links'
          });
        }
      });
    });
  }

  checkAnchorLinks(anchorLinks, results) {
    if (anchorLinks.length === 0) return;

    // Note: Full validation would require checking if anchors exist on page
    // This is a basic structure check
    const validAnchors = anchorLinks.filter(l => 
      l.href && l.href.length > 1 && l.href !== '#'
    );

    const emptyAnchors = anchorLinks.filter(l => l.href === '#');

    if (emptyAnchors.length > 0) {
      results.warnings.push({
        name: 'Empty Anchor Links',
        message: `${emptyAnchors.length} links have href="#" with no target`,
        category: 'links'
      });
    }

    if (validAnchors.length > 0) {
      results.items.push({
        name: 'Anchor Links',
        status: `${validAnchors.length} anchor links found`
      });
    }
  }

  checkMailtoLinks(mailtoLinks, results) {
    if (mailtoLinks.length === 0) return;

    const validMailto = [];
    const invalidMailto = [];

    mailtoLinks.forEach(link => {
      const email = link.href.replace('mailto:', '').split('?')[0];
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      
      if (emailRegex.test(email)) {
        validMailto.push(link);
      } else {
        invalidMailto.push(link);
      }
    });

    if (invalidMailto.length > 0) {
      results.failed.push({
        name: 'Invalid Email Links',
        message: `${invalidMailto.length} mailto links have invalid email format`,
        category: 'links'
      });
    }

    if (validMailto.length > 0) {
      results.passed.push({
        name: 'Email Links',
        message: `${validMailto.length} valid email links found`,
        category: 'links'
      });
    }
  }

  checkTelLinks(telLinks, results) {
    if (telLinks.length === 0) return;

    const validTel = [];
    const invalidTel = [];

    telLinks.forEach(link => {
      const phone = link.href.replace('tel:', '').replace(/[\s\-\(\)\.]/g, '');
      // Basic phone validation (at least 7 digits)
      if (/^\+?\d{7,15}$/.test(phone)) {
        validTel.push(link);
      } else {
        invalidTel.push(link);
      }
    });

    if (invalidTel.length > 0) {
      results.warnings.push({
        name: 'Suspicious Phone Links',
        message: `${invalidTel.length} tel links may have formatting issues`,
        category: 'links'
      });
    }

    if (validTel.length > 0) {
      results.passed.push({
        name: 'Phone Links',
        message: `${validTel.length} valid phone links found`,
        category: 'links'
      });
    }
  }
}
