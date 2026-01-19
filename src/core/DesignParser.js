import fs from 'fs/promises';
import path from 'path';

export class DesignParser {
  constructor() {
    this.supportedFormats = ['.json', '.xd-export'];
  }

  /**
   * Parse design spec from a file
   * Supports JSON exports from XD or custom design spec files
   */
  async parseFile(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const content = await fs.readFile(filePath, 'utf-8');
    
    if (ext === '.json') {
      return this.parseJSON(content);
    }
    
    throw new Error(`Unsupported file format: ${ext}`);
  }

  /**
   * Parse JSON design specifications
   */
  parseJSON(content) {
    const raw = JSON.parse(content);
    
    // Handle different JSON structures
    if (raw.artboards) {
      // XD-style export
      return this.parseXDExport(raw);
    }
    
    // Standard autoQA format
    return this.normalizeSpec(raw);
  }

  /**
   * Parse XD export format
   * XD exports design specs as JSON with artboards, assets, and styles
   */
  parseXDExport(xdData) {
    const spec = {
      name: xdData.name || 'XD Design',
      version: xdData.version,
      colors: {},
      typography: {},
      spacing: {},
      components: [],
      referenceScreenshots: {}
    };

    // Extract color palette from XD assets
    if (xdData.resources?.colors) {
      xdData.resources.colors.forEach((color, index) => {
        const name = color.name || `color-${index}`;
        spec.colors[name] = {
          hex: color.value || this.rgbaToHex(color),
          usage: color.usage || 'general'
        };
      });
    }

    // Extract typography styles
    if (xdData.resources?.characterStyles) {
      xdData.resources.characterStyles.forEach((style) => {
        spec.typography[style.name || 'default'] = {
          fontFamily: style.fontFamily,
          fontSize: style.fontSize,
          fontWeight: style.fontWeight,
          lineHeight: style.lineHeight,
          letterSpacing: style.letterSpacing,
          color: style.color
        };
      });
    }

    // Extract components from artboards
    if (xdData.artboards) {
      xdData.artboards.forEach((artboard) => {
        if (artboard.children) {
          this.extractComponents(artboard.children, spec.components);
        }
        
        // Map artboard to viewport
        if (artboard.width <= 480) {
          spec.referenceScreenshots.mobile = artboard.exportPath;
        } else if (artboard.width <= 1024) {
          spec.referenceScreenshots.tablet = artboard.exportPath;
        } else {
          spec.referenceScreenshots.desktop = artboard.exportPath;
        }
      });
    }

    // Extract spacing/grid settings
    if (xdData.resources?.grids) {
      const grid = xdData.resources.grids[0];
      spec.spacing = {
        baseUnit: grid?.gutterWidth || 8,
        containerMaxWidth: grid?.maxWidth || 1200,
        columns: grid?.columns || 12,
        gutter: grid?.gutterWidth || 24,
        margin: grid?.margin || 24
      };
    }

    return spec;
  }

  /**
   * Extract components recursively from XD structure
   */
  extractComponents(children, components) {
    children.forEach((child) => {
      if (child.type === 'component' || child.type === 'group') {
        components.push({
          name: child.name,
          type: child.type,
          bounds: child.bounds,
          styles: child.style,
          children: child.children?.length || 0
        });
      }
      
      if (child.children) {
        this.extractComponents(child.children, components);
      }
    });
  }

  /**
   * Parse manually entered specifications
   */
  parseManualSpecs(specs) {
    return {
      name: 'Manual Design Spec',
      colors: {
        primary: { hex: specs.primaryColor, usage: 'primary' },
        secondary: { hex: specs.secondaryColor, usage: 'secondary' },
        background: { hex: specs.backgroundColor || '#ffffff', usage: 'background' },
        text: { hex: specs.textColor || '#333333', usage: 'text' }
      },
      typography: {
        heading: {
          fontFamily: specs.fontFamily,
          fontSize: parseInt(specs.headingFontSize) || 32,
          fontWeight: specs.headingFontWeight || '700'
        },
        body: {
          fontFamily: specs.fontFamily,
          fontSize: parseInt(specs.bodyFontSize) || 16,
          fontWeight: specs.bodyFontWeight || '400',
          lineHeight: specs.lineHeight || '1.5'
        }
      },
      spacing: {
        baseUnit: parseInt(specs.baseSpacing) || 8,
        containerMaxWidth: parseInt(specs.containerMaxWidth) || 1200
      },
      components: [],
      referenceScreenshots: {}
    };
  }

  /**
   * Get default specifications for basic checks
   */
  getDefaultSpec() {
    return {
      name: 'Default Spec',
      colors: {},
      typography: {
        body: {
          minFontSize: 14,
          maxFontSize: 18
        },
        heading: {
          minFontSize: 24,
          maxFontSize: 72
        }
      },
      spacing: {
        baseUnit: 8,
        containerMaxWidth: 1400
      },
      accessibility: {
        minContrastRatio: 4.5,
        minTouchTargetSize: 44
      },
      components: [],
      referenceScreenshots: {}
    };
  }

  /**
   * Normalize any spec to standard format
   */
  normalizeSpec(raw) {
    return {
      name: raw.name || 'Design Spec',
      colors: raw.colors || {},
      typography: raw.typography || raw.fonts || {},
      spacing: raw.spacing || raw.layout || {},
      components: raw.components || [],
      referenceScreenshots: raw.referenceScreenshots || raw.screenshots || {},
      breakpoints: raw.breakpoints || {
        mobile: 375,
        tablet: 768,
        desktop: 1440
      },
      accessibility: raw.accessibility || {}
    };
  }

  /**
   * Convert RGBA object to hex
   */
  rgbaToHex(color) {
    if (typeof color === 'string') return color;
    
    const r = Math.round(color.r || 0);
    const g = Math.round(color.g || 0);
    const b = Math.round(color.b || 0);
    
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }
}
