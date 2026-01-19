import fs from 'fs/promises';
import path from 'path';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

/**
 * Visual Checker - Compares screenshots against reference images
 */
export class VisualChecker {
  constructor(config = {}) {
    this.threshold = config.visualThreshold || 0.1; // Pixel difference threshold
    this.diffColor = config.diffColor || { r: 255, g: 0, b: 255 }; // Magenta for diffs
  }

  async check(capturedScreenshots, referenceScreenshots, outputPath) {
    const results = {
      passed: [],
      failed: [],
      warnings: [],
      summary: '',
      items: [],
      diffImages: {}
    };

    if (!referenceScreenshots || Object.keys(referenceScreenshots).length === 0) {
      results.warnings.push({
        name: 'No Reference Screenshots',
        message: 'No reference screenshots provided for visual comparison. Skipping visual diff.',
        category: 'visual'
      });
      results.summary = 'Visual comparison skipped - no reference images';
      return results;
    }

    const diffDir = path.join(outputPath, 'visual-diff');
    await fs.mkdir(diffDir, { recursive: true });

    for (const [viewport, capturedPath] of Object.entries(capturedScreenshots)) {
      const referencePath = referenceScreenshots[viewport];
      
      if (!referencePath) {
        results.warnings.push({
          name: `Missing Reference: ${viewport}`,
          message: `No reference screenshot for ${viewport} viewport`,
          category: 'visual'
        });
        continue;
      }

      try {
        const comparison = await this.compareImages(
          capturedPath,
          referencePath,
          path.join(diffDir, `diff-${viewport}.png`)
        );

        results.diffImages[viewport] = comparison.diffPath;
        
        if (comparison.percentDiff <= 1) {
          results.passed.push({
            name: `Visual Match: ${viewport}`,
            message: `${viewport} viewport matches reference (${comparison.percentDiff.toFixed(2)}% difference)`,
            category: 'visual',
            details: {
              viewport,
              percentDiff: comparison.percentDiff,
              pixelsDiff: comparison.pixelsDiff
            }
          });
        } else if (comparison.percentDiff <= 5) {
          results.warnings.push({
            name: `Visual Difference: ${viewport}`,
            message: `${viewport} has minor differences (${comparison.percentDiff.toFixed(2)}%)`,
            category: 'visual',
            details: {
              viewport,
              percentDiff: comparison.percentDiff,
              diffImage: comparison.diffPath
            }
          });
        } else {
          results.failed.push({
            name: `Visual Mismatch: ${viewport}`,
            message: `${viewport} differs significantly from reference (${comparison.percentDiff.toFixed(2)}%)`,
            category: 'visual',
            details: {
              viewport,
              percentDiff: comparison.percentDiff,
              pixelsDiff: comparison.pixelsDiff,
              diffImage: comparison.diffPath
            }
          });
        }

        results.items.push({
          name: viewport,
          status: `${comparison.percentDiff.toFixed(2)}% different`
        });

      } catch (error) {
        results.failed.push({
          name: `Visual Comparison Error: ${viewport}`,
          message: `Failed to compare ${viewport}: ${error.message}`,
          category: 'visual'
        });
      }
    }

    const totalComparisons = results.passed.length + results.failed.length;
    results.summary = `Compared ${totalComparisons} viewport(s) against reference images`;
    
    return results;
  }

  async compareImages(capturedPath, referencePath, diffPath) {
    // Read images
    const capturedBuffer = await fs.readFile(capturedPath);
    const referenceBuffer = await fs.readFile(referencePath);
    
    const captured = PNG.sync.read(capturedBuffer);
    const reference = PNG.sync.read(referenceBuffer);

    // Handle size differences
    const width = Math.max(captured.width, reference.width);
    const height = Math.max(captured.height, reference.height);

    // Resize if needed (pad smaller image)
    const normalizedCaptured = this.normalizeImage(captured, width, height);
    const normalizedReference = this.normalizeImage(reference, width, height);

    // Create diff image
    const diff = new PNG({ width, height });
    
    const pixelsDiff = pixelmatch(
      normalizedCaptured.data,
      normalizedReference.data,
      diff.data,
      width,
      height,
      { 
        threshold: this.threshold,
        diffColor: [this.diffColor.r, this.diffColor.g, this.diffColor.b],
        alpha: 0.3,
        diffMask: false
      }
    );

    // Save diff image
    await fs.writeFile(diffPath, PNG.sync.write(diff));

    const totalPixels = width * height;
    const percentDiff = (pixelsDiff / totalPixels) * 100;

    return {
      pixelsDiff,
      totalPixels,
      percentDiff,
      diffPath,
      dimensions: { width, height }
    };
  }

  normalizeImage(png, targetWidth, targetHeight) {
    if (png.width === targetWidth && png.height === targetHeight) {
      return png;
    }

    const normalized = new PNG({ width: targetWidth, height: targetHeight });
    
    // Fill with white background
    for (let y = 0; y < targetHeight; y++) {
      for (let x = 0; x < targetWidth; x++) {
        const idx = (targetWidth * y + x) << 2;
        normalized.data[idx] = 255;     // R
        normalized.data[idx + 1] = 255; // G
        normalized.data[idx + 2] = 255; // B
        normalized.data[idx + 3] = 255; // A
      }
    }

    // Copy original image data
    for (let y = 0; y < png.height && y < targetHeight; y++) {
      for (let x = 0; x < png.width && x < targetWidth; x++) {
        const srcIdx = (png.width * y + x) << 2;
        const dstIdx = (targetWidth * y + x) << 2;
        
        normalized.data[dstIdx] = png.data[srcIdx];
        normalized.data[dstIdx + 1] = png.data[srcIdx + 1];
        normalized.data[dstIdx + 2] = png.data[srcIdx + 2];
        normalized.data[dstIdx + 3] = png.data[srcIdx + 3];
      }
    }

    return normalized;
  }
}
