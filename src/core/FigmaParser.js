import fetch from 'node-fetch';

/**
 * Figma API Integration
 * Fetches design tokens and styles from a Figma file
 */
export class FigmaParser {
  constructor(accessToken) {
    this.accessToken = accessToken;
    this.baseUrl = 'https://api.figma.com/v1';
  }

  /**
   * Fetch and parse a Figma file
   * @param {string} fileKey - The Figma file key (from URL: figma.com/file/{fileKey}/...)
   */
  async parseFile(fileKey) {
    if (!this.accessToken) {
      throw new Error('Figma access token is required. Get one from figma.com/developers');
    }

    const fileData = await this.fetchFile(fileKey);
    const styles = await this.fetchStyles(fileKey);
    
    return this.convertToDesignSpec(fileData, styles);
  }

  async fetchFile(fileKey) {
    const response = await fetch(`${this.baseUrl}/files/${fileKey}`, {
      headers: {
        'X-Figma-Token': this.accessToken
      }
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Figma API error: ${error.err || response.statusText}`);
    }

    return response.json();
  }

  async fetchStyles(fileKey) {
    const response = await fetch(`${this.baseUrl}/files/${fileKey}/styles`, {
      headers: {
        'X-Figma-Token': this.accessToken
      }
    });

    if (!response.ok) {
      return { meta: { styles: [] } };
    }

    return response.json();
  }

  async fetchImages(fileKey, nodeIds) {
    const ids = nodeIds.join(',');
    const response = await fetch(
      `${this.baseUrl}/images/${fileKey}?ids=${ids}&format=png&scale=2`,
      {
        headers: {
          'X-Figma-Token': this.accessToken
        }
      }
    );

    if (!response.ok) {
      return { images: {} };
    }

    return response.json();
  }

  convertToDesignSpec(fileData, stylesData) {
    const spec = {
      name: fileData.name || 'Figma Design',
      source: 'figma',
      version: fileData.version,
      lastModified: fileData.lastModified,
      colors: {},
      typography: {},
      spacing: {
        baseUnit: 8,
        containerMaxWidth: 1200
      },
      components: [],
      referenceScreenshots: {}
    };

    // Extract colors from document
    this.extractColors(fileData.document, spec.colors);
    
    // Extract typography styles
    this.extractTypography(fileData.document, spec.typography);
    
    // Extract components
    this.extractComponents(fileData.document, spec.components);

    // Process published styles
    if (stylesData.meta?.styles) {
      stylesData.meta.styles.forEach(style => {
        if (style.style_type === 'FILL') {
          spec.colors[style.name] = {
            usage: style.description || 'color',
            styleKey: style.key
          };
        } else if (style.style_type === 'TEXT') {
          spec.typography[style.name] = {
            usage: style.description || 'text style',
            styleKey: style.key
          };
        }
      });
    }

    return spec;
  }

  extractColors(node, colors, depth = 0) {
    if (depth > 10) return; // Prevent deep recursion

    // Check for fills
    if (node.fills && Array.isArray(node.fills)) {
      node.fills.forEach((fill, index) => {
        if (fill.type === 'SOLID' && fill.color) {
          const hex = this.rgbToHex(fill.color);
          const name = node.name || `color-${Object.keys(colors).length}`;
          
          // Only add if it's a meaningful color (not pure white/black unless named)
          if (!colors[hex] && (node.name || (hex !== '#ffffff' && hex !== '#000000'))) {
            colors[hex] = {
              hex,
              name: name,
              opacity: fill.opacity || 1
            };
          }
        }
      });
    }

    // Recurse into children
    if (node.children) {
      node.children.forEach(child => {
        this.extractColors(child, colors, depth + 1);
      });
    }
  }

  extractTypography(node, typography, depth = 0) {
    if (depth > 10) return;

    // Check for text styles
    if (node.type === 'TEXT' && node.style) {
      const style = node.style;
      const name = node.name || `text-${Object.keys(typography).length}`;
      
      if (!typography[name]) {
        typography[name] = {
          fontFamily: style.fontFamily,
          fontSize: style.fontSize,
          fontWeight: style.fontWeight,
          lineHeight: style.lineHeightPx || style.lineHeightPercent,
          letterSpacing: style.letterSpacing,
          textCase: style.textCase
        };
      }
    }

    // Recurse into children
    if (node.children) {
      node.children.forEach(child => {
        this.extractTypography(child, typography, depth + 1);
      });
    }
  }

  extractComponents(node, components, depth = 0) {
    if (depth > 5) return;

    // Check for component definitions
    if (node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') {
      components.push({
        id: node.id,
        name: node.name,
        type: node.type,
        description: node.description,
        size: node.absoluteBoundingBox ? {
          width: node.absoluteBoundingBox.width,
          height: node.absoluteBoundingBox.height
        } : null
      });
    }

    // Check for frames (potential screen designs)
    if (node.type === 'FRAME' && node.absoluteBoundingBox) {
      const { width } = node.absoluteBoundingBox;
      // Identify viewport type based on width
      if (width >= 1200) {
        components.push({ name: node.name, viewport: 'desktop', id: node.id });
      } else if (width >= 768) {
        components.push({ name: node.name, viewport: 'tablet', id: node.id });
      } else if (width >= 320) {
        components.push({ name: node.name, viewport: 'mobile', id: node.id });
      }
    }

    // Recurse into children
    if (node.children) {
      node.children.forEach(child => {
        this.extractComponents(child, components, depth + 1);
      });
    }
  }

  rgbToHex(color) {
    const r = Math.round((color.r || 0) * 255);
    const g = Math.round((color.g || 0) * 255);
    const b = Math.round((color.b || 0) * 255);
    
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }
}

/**
 * Parse a Figma file URL to extract the file key
 */
export function parseFigmaUrl(url) {
  // Handle URLs like:
  // https://www.figma.com/file/ABC123/FileName
  // https://www.figma.com/design/ABC123/FileName
  const match = url.match(/figma\.com\/(file|design)\/([a-zA-Z0-9]+)/);
  return match ? match[2] : null;
}
