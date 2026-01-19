import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { QAEngine } from './core/QAEngine.js';
import { DesignParser } from './core/DesignParser.js';
import { ReportGenerator } from './core/ReportGenerator.js';
import { FigmaParser, parseFigmaUrl } from './core/FigmaParser.js';
import fs from 'fs/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Configure multer for file uploads
const upload = multer({ 
  dest: 'uploads/',
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.json', '.xd'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext) || file.mimetype === 'application/json') {
      cb(null, true);
    } else {
      cb(new Error('Only JSON design spec files are supported'));
    }
  }
});

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, '../public')));

// Serve examples directory
app.use('/examples', express.static(path.join(__dirname, '../examples')));

// Serve reports directory
app.use('/reports', express.static(path.join(process.cwd(), 'qa-reports')));

// API: Run QA check
app.post('/api/check', async (req, res) => {
  const { url, designSpec, checks, options } = req.body;
  
  if (!url) {
    return res.status(400).json({ error: 'URL is required' });
  }

  try {
    const timestamp = Date.now();
    const outputPath = path.join(process.cwd(), 'qa-reports', `report-${timestamp}`);
    
    const qaEngine = new QAEngine({
      url,
      outputPath,
      checks: checks || undefined,
      manualSpecs: designSpec,
      ...options
    });

    // Load design spec
    if (designSpec) {
      const parser = new DesignParser();
      qaEngine.designSpec = parser.parseManualSpecs(designSpec);
    } else {
      await qaEngine.loadDesignSpec();
    }

    // Capture website
    await qaEngine.captureWebsite();

    // Analyze
    const results = await qaEngine.analyze();

    // Generate report
    const reportGenerator = new ReportGenerator(outputPath);
    await reportGenerator.generate(results);

    // Close browser
    await qaEngine.close();

    res.json({
      success: true,
      results,
      reportPath: `/reports/report-${timestamp}/report.html`,
      screenshotsPath: `/reports/report-${timestamp}/screenshots`
    });
  } catch (error) {
    console.error('QA check failed:', error);
    res.status(500).json({ 
      error: 'QA check failed', 
      message: error.message 
    });
  }
});

// API: Parse Figma file
app.post('/api/figma/parse', async (req, res) => {
  const { figmaUrl, accessToken } = req.body;

  if (!figmaUrl) {
    return res.status(400).json({ error: 'Figma URL is required' });
  }

  if (!accessToken) {
    return res.status(400).json({ 
      error: 'Figma access token is required',
      help: 'Get your token from https://www.figma.com/developers/api#access-tokens'
    });
  }

  try {
    const fileKey = parseFigmaUrl(figmaUrl);
    if (!fileKey) {
      return res.status(400).json({ error: 'Invalid Figma URL. Expected format: figma.com/file/XXXXX/...' });
    }

    const parser = new FigmaParser(accessToken);
    const designSpec = await parser.parseFile(fileKey);

    res.json({
      success: true,
      designSpec,
      message: `Extracted ${Object.keys(designSpec.colors).length} colors and ${Object.keys(designSpec.typography).length} text styles`
    });
  } catch (error) {
    console.error('Figma parse failed:', error);
    res.status(500).json({ 
      error: 'Failed to parse Figma file', 
      message: error.message 
    });
  }
});

// API: Upload design spec file
app.post('/api/upload-design', upload.single('designFile'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  try {
    const content = await fs.readFile(req.file.path, 'utf-8');
    const parser = new DesignParser();
    const designSpec = parser.parseJSON(content);

    // Clean up uploaded file
    await fs.unlink(req.file.path);

    res.json({
      success: true,
      designSpec,
      filename: req.file.originalname
    });
  } catch (error) {
    // Clean up on error
    try { await fs.unlink(req.file.path); } catch {}
    
    res.status(400).json({ 
      error: 'Failed to parse design file', 
      message: error.message 
    });
  }
});

// API: Get available reports
app.get('/api/reports', async (req, res) => {
  try {
    const reportsDir = path.join(process.cwd(), 'qa-reports');
    
    try {
      await fs.access(reportsDir);
    } catch {
      return res.json({ reports: [] });
    }

    const entries = await fs.readdir(reportsDir, { withFileTypes: true });
    const reports = [];

    for (const entry of entries) {
      if (entry.isDirectory() && entry.name.startsWith('report-')) {
        const reportPath = path.join(reportsDir, entry.name, 'report.json');
        try {
          const content = await fs.readFile(reportPath, 'utf-8');
          const data = JSON.parse(content);
          reports.push({
            id: entry.name,
            url: data.url,
            timestamp: data.timestamp,
            passed: data.passed?.length || 0,
            failed: data.failed?.length || 0,
            warnings: data.warnings?.length || 0
          });
        } catch {
          // Skip invalid reports
        }
      }
    }

    reports.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    res.json({ reports });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get reports' });
  }
});

// API: Get specific report
app.get('/api/reports/:id', async (req, res) => {
  try {
    const reportPath = path.join(process.cwd(), 'qa-reports', req.params.id, 'report.json');
    const content = await fs.readFile(reportPath, 'utf-8');
    res.json(JSON.parse(content));
  } catch (error) {
    res.status(404).json({ error: 'Report not found' });
  }
});

// Serve the main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.listen(PORT, () => {
  console.log(`
  ╔═══════════════════════════════════════════════════════════╗
  ║                                                           ║
  ║   🔍 AutoQA Server Running                                ║
  ║                                                           ║
  ║   Web UI:  http://localhost:${PORT}                         ║
  ║   API:     http://localhost:${PORT}/api                     ║
  ║                                                           ║
  ╚═══════════════════════════════════════════════════════════╝
  `);
});
