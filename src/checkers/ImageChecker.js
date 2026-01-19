/**
 * Image Checker - Validates images on the website
 */
export class ImageChecker {
  constructor(config = {}) {
    this.maxFileSize = config.maxImageSize || 500000; // 500KB default
    this.minWidth = config.minImageWidth || 50;
    this.checkLazyLoading = config.checkLazyLoading !== false;
  }

  async check(pageData, designSpec) {
    const results = {
      passed: [],
      failed: [],
      warnings: [],
      summary: '',
      items: []
    };

    const images = pageData.images || [];
    
    if (images.length === 0) {
      results.items.push({
        name: 'Images',
        status: 'No images found on page'
      });
      results.summary = 'No images to check';
      return results;
    }

    // Check each image
    this.checkImageDimensions(images, results);
    this.checkImageSources(images, results);
    this.checkLazyLoadingUsage(images, results);
    this.checkImageFormats(images, results);

    // Summary statistics
    const issues = results.failed.length + results.warnings.length;
    results.summary = `Analyzed ${images.length} images, found ${issues} issue(s)`;

    results.items.push({
      name: 'Total Images',
      status: `${images.length} images found`
    });
    
    return results;
  }

  checkImageDimensions(images, results) {
    let oversizedCount = 0;
    let undersizedCount = 0;
    let missingDimensions = 0;

    images.forEach((img, index) => {
      // Check for missing natural dimensions (image may not have loaded)
      if (!img.naturalWidth || !img.naturalHeight) {
        missingDimensions++;
        return;
      }

      // Check for images displayed larger than their natural size (will be blurry)
      if (img.displayWidth > img.naturalWidth * 1.5 || 
          img.displayHeight > img.naturalHeight * 1.5) {
        oversizedCount++;
        results.warnings.push({
          name: 'Upscaled Image',
          message: `Image may appear blurry (natural: ${img.naturalWidth}x${img.naturalHeight}, displayed: ${img.displayWidth}x${img.displayHeight})`,
          category: 'images',
          details: { src: img.src?.substring(0, 80) }
        });
      }

      // Check for images much larger than display size (wasted bandwidth)
      if (img.naturalWidth > img.displayWidth * 3 && 
          img.displayWidth > 0 && 
          img.naturalWidth > 500) {
        undersizedCount++;
        results.warnings.push({
          name: 'Oversized Image File',
          message: `Image is ${img.naturalWidth}x${img.naturalHeight} but displayed at ${img.displayWidth}x${img.displayHeight}. Consider resizing.`,
          category: 'images',
          details: { src: img.src?.substring(0, 80) }
        });
      }

      // Check for very small images that might be tracking pixels
      if (img.naturalWidth === 1 && img.naturalHeight === 1) {
        results.items.push({
          name: 'Tracking Pixel',
          status: `Possible tracking pixel: ${img.src?.substring(0, 50)}`
        });
      }
    });

    if (oversizedCount === 0 && undersizedCount === 0) {
      results.passed.push({
        name: 'Image Dimensions',
        message: 'All images are appropriately sized for their display dimensions',
        category: 'images'
      });
    }

    if (missingDimensions > 0) {
      results.items.push({
        name: 'Images Without Dimensions',
        status: `${missingDimensions} image(s) may not have loaded`
      });
    }
  }

  checkImageSources(images, results) {
    const issues = [];

    images.forEach((img, index) => {
      const src = img.src || '';

      // Check for data URIs (may bloat HTML)
      if (src.startsWith('data:')) {
        const size = Math.round(src.length * 0.75); // Approximate decoded size
        if (size > 10000) { // 10KB
          issues.push({
            type: 'Large Data URI',
            message: `Image ${index + 1} uses a large data URI (~${Math.round(size/1024)}KB). Consider external file.`
          });
        }
      }

      // Check for HTTP images on HTTPS page (mixed content)
      if (src.startsWith('http://')) {
        results.failed.push({
          name: 'Mixed Content',
          message: `Image loaded over HTTP: ${src.substring(0, 80)}`,
          category: 'images'
        });
      }

      // Check for broken image patterns
      const brokenPatterns = [
        /placeholder/i,
        /noimage/i,
        /missing/i,
        /default\.png$/i,
        /placeholder\.jpg$/i
      ];

      brokenPatterns.forEach(pattern => {
        if (pattern.test(src)) {
          results.warnings.push({
            name: 'Possible Placeholder Image',
            message: `Image may be a placeholder: ${src.substring(0, 80)}`,
            category: 'images'
          });
        }
      });
    });

    issues.forEach(issue => {
      results.warnings.push({
        name: issue.type,
        message: issue.message,
        category: 'images'
      });
    });

    if (results.failed.filter(f => f.name === 'Mixed Content').length === 0) {
      results.passed.push({
        name: 'Secure Image Loading',
        message: 'All images are loaded over HTTPS or relative URLs',
        category: 'images'
      });
    }
  }

  checkLazyLoadingUsage(images, results) {
    if (!this.checkLazyLoading) return;

    const lazyLoaded = images.filter(img => img.loading === 'lazy');
    const eagerOrMissing = images.filter(img => img.loading !== 'lazy');

    // First few images should NOT be lazy loaded (above the fold)
    const firstImages = images.slice(0, 3);
    const lazyFirstImages = firstImages.filter(img => img.loading === 'lazy');

    if (lazyFirstImages.length > 0) {
      results.warnings.push({
        name: 'Lazy Loading Above Fold',
        message: `${lazyFirstImages.length} of the first 3 images use lazy loading. Consider eager loading for above-the-fold content.`,
        category: 'images'
      });
    }

    // Images after the first few should consider lazy loading
    const laterImages = images.slice(3);
    const notLazyLaterImages = laterImages.filter(img => img.loading !== 'lazy');

    if (notLazyLaterImages.length > 5) {
      results.warnings.push({
        name: 'Missing Lazy Loading',
        message: `${notLazyLaterImages.length} below-the-fold images could benefit from lazy loading`,
        category: 'images'
      });
    }

    if (lazyLoaded.length > 0) {
      results.passed.push({
        name: 'Lazy Loading Implementation',
        message: `${lazyLoaded.length} image(s) use native lazy loading`,
        category: 'images'
      });
    }

    results.items.push({
      name: 'Lazy Loading',
      status: `${lazyLoaded.length}/${images.length} images use lazy loading`
    });
  }

  checkImageFormats(images, results) {
    const formatCounts = {
      webp: 0,
      avif: 0,
      svg: 0,
      png: 0,
      jpg: 0,
      gif: 0,
      other: 0
    };

    images.forEach(img => {
      const src = img.src?.toLowerCase() || '';
      
      if (src.includes('.webp') || src.includes('format=webp')) {
        formatCounts.webp++;
      } else if (src.includes('.avif')) {
        formatCounts.avif++;
      } else if (src.includes('.svg')) {
        formatCounts.svg++;
      } else if (src.includes('.png')) {
        formatCounts.png++;
      } else if (src.includes('.jpg') || src.includes('.jpeg')) {
        formatCounts.jpg++;
      } else if (src.includes('.gif')) {
        formatCounts.gif++;
      } else {
        formatCounts.other++;
      }
    });

    // Report format usage
    const formatReport = Object.entries(formatCounts)
      .filter(([_, count]) => count > 0)
      .map(([format, count]) => `${format.toUpperCase()}: ${count}`)
      .join(', ');

    results.items.push({
      name: 'Image Formats',
      status: formatReport || 'Unknown formats'
    });

    // Suggest modern formats
    const modernFormats = formatCounts.webp + formatCounts.avif;
    const legacyFormats = formatCounts.png + formatCounts.jpg;

    if (legacyFormats > 5 && modernFormats === 0) {
      results.warnings.push({
        name: 'Modern Image Formats',
        message: `Consider using WebP or AVIF formats for better compression. Found ${legacyFormats} PNG/JPG images.`,
        category: 'images'
      });
    } else if (modernFormats > 0) {
      results.passed.push({
        name: 'Modern Image Formats',
        message: `Using modern image formats (${modernFormats} WebP/AVIF images)`,
        category: 'images'
      });
    }

    // Check for animated GIFs (suggest video)
    if (formatCounts.gif > 2) {
      results.warnings.push({
        name: 'GIF Usage',
        message: `Found ${formatCounts.gif} GIF images. Consider using video or animated WebP for better performance.`,
        category: 'images'
      });
    }
  }
}
