# AutoQA - Automated Website Quality Assurance Tool

🔍 A powerful JavaScript tool to automatically compare your live website against XD design specifications and perform comprehensive QA checks.

## Features

- **Figma Integration**: Connect directly to Figma API to extract colors, typography, and components
- **Design File Upload**: Upload JSON design specs exported from XD, Figma, or other tools
- **Design Comparison**: Compare colors, typography, and spacing against your design specs
- **Visual Regression Testing**: Screenshot comparison with pixel-level diff detection
- **Responsive Testing**: Test across mobile, tablet, and desktop viewports
- **Accessibility Checks**: WCAG compliance checking for images, links, forms, and more
- **Typography Analysis**: Heading hierarchy, font sizes, and consistency
- **Link Validation**: Check for broken, empty, or problematic links
- **Image Optimization**: Check for proper sizing, lazy loading, and modern formats
- **Beautiful Reports**: Generate detailed HTML reports with actionable insights

## Installation

```bash
cd autoQA
npm install
```

## Quick Start

### 1. Using the Web UI

Start the server and access the web interface:

```bash
npm run server
```

Then open http://localhost:3000 in your browser.

### 2. Using the CLI

Run an interactive QA check:

```bash
npm run qa interactive
```

Or run with specific parameters:

```bash
npm run qa check --url https://example.com --design ./design-spec.json --output ./report
```

### 3. Initialize a Configuration

Create a reusable configuration file:

```bash
npm run qa init
```

## Design Specification Format

AutoQA accepts design specs in JSON format. You can export from Adobe XD or create manually:

```json
{
  "name": "My Website Design",
  "colors": {
    "primary": { "hex": "#007bff", "usage": "Primary actions" },
    "secondary": { "hex": "#6c757d", "usage": "Secondary elements" }
  },
  "typography": {
    "heading": {
      "fontFamily": "Inter, sans-serif",
      "fontSize": 48,
      "fontWeight": "700"
    },
    "body": {
      "fontFamily": "Inter, sans-serif",
      "fontSize": 16,
      "lineHeight": 1.6
    }
  },
  "spacing": {
    "baseUnit": 8,
    "containerMaxWidth": 1200
  }
}
```

See `examples/design-spec.json` for a complete example.

## QA Checks

### 🎨 Color Accuracy
- Matches colors against design spec using Delta E color difference
- Detects color consistency issues
- Checks for sufficient contrast

### 📝 Typography
- Validates heading hierarchy (H1-H6)
- Checks font sizes and families against specs
- Ensures proper line heights
- Warns about font consistency

### 📐 Spacing & Layout
- Validates spacing follows your grid system
- Checks button and component padding
- Ensures consistent spacing patterns

### 📱 Responsive Design
- Tests mobile, tablet, and desktop viewports
- Detects horizontal overflow
- Checks touch target sizes on mobile
- Validates readable font sizes

### ♿ Accessibility
- Image alt text validation
- Link accessibility (descriptive text)
- Form label checking
- Heading structure validation
- ARIA usage detection

### 🖼️ Image Quality
- Dimension validation (not upscaled/oversized)
- Lazy loading recommendations
- Modern format suggestions (WebP/AVIF)
- Mixed content detection

### 🔗 Links & Navigation
- Categorizes internal/external links
- Validates mailto and tel links
- Detects problematic patterns
- Checks for security issues

### 👁️ Visual Comparison
- Pixel-by-pixel screenshot comparison
- Generates visual diff images
- Configurable tolerance threshold

## Configuration Options

Create `autoqa.config.json` in your project root:

```json
{
  "url": "https://your-website.com",
  "designSpec": "./design-spec.json",
  "colorTolerance": 10,
  "fontSizeTolerance": 2,
  "spacingTolerance": 5,
  "viewports": [
    { "name": "mobile", "width": 375, "height": 812 },
    { "name": "tablet", "width": 768, "height": 1024 },
    { "name": "desktop", "width": 1440, "height": 900 }
  ],
  "checks": [
    "colors",
    "typography",
    "spacing",
    "responsive",
    "accessibility",
    "images",
    "links",
    "visual"
  ]
}
```

## API Usage

Use AutoQA programmatically in your Node.js projects:

```javascript
import { QAEngine } from './src/core/QAEngine.js';
import { ReportGenerator } from './src/core/ReportGenerator.js';

const qaEngine = new QAEngine({
  url: 'https://example.com',
  designSpec: './design-spec.json',
  outputPath: './qa-report'
});

await qaEngine.loadDesignSpec();
await qaEngine.captureWebsite();
const results = await qaEngine.analyze();

const reporter = new ReportGenerator('./qa-report');
await reporter.generate(results);

await qaEngine.close();
```

## REST API

When running the server (`npm run server`), these endpoints are available:

### POST /api/check
Run a QA check on a website.

```json
{
  "url": "https://example.com",
  "checks": ["colors", "typography", "accessibility"],
  "designSpec": {
    "primaryColor": "#007bff",
    "fontFamily": "Arial, sans-serif"
  },
  "options": {
    "colorTolerance": 10
  }
}
```

### GET /api/reports
Get list of all generated reports.

### GET /api/reports/:id
Get a specific report by ID.

## XD Design Export

To export your Adobe XD design for use with AutoQA:

1. Open your design in Adobe XD
2. Use a plugin like "Design Tokens" or "Export Kit"
3. Export as JSON with colors and typography
4. Upload the JSON file in AutoQA's "Upload File" tab

## Figma Integration

AutoQA can connect directly to Figma's API:

1. Get your personal access token from [Figma Developers](https://www.figma.com/developers/api#access-tokens)
2. In AutoQA, go to the "Figma Import" tab
3. Paste your Figma file URL (e.g., `https://www.figma.com/file/XXXXX/...`)
4. Enter your access token
5. Click "Import from Figma"

AutoQA will automatically extract:
- Color styles
- Typography styles
- Component definitions
- Frame/artboard dimensions

## Output

AutoQA generates:

- `report.html` - Beautiful, interactive HTML report
- `report.json` - Machine-readable JSON data
- `screenshots/` - Captured screenshots for each viewport
- `visual-diff/` - Diff images for visual comparison (if reference provided)

## Contributing

Contributions are welcome! Please feel free to submit issues and pull requests.

## License

MIT License - feel free to use in personal and commercial projects.
