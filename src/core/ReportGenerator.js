import fs from 'fs/promises';
import path from 'path';

export class ReportGenerator {
  constructor(outputPath) {
    this.outputPath = outputPath;
  }

  async generate(results) {
    // Create output directory
    await fs.mkdir(this.outputPath, { recursive: true });
    
    // Generate JSON report
    await this.generateJSONReport(results);
    
    // Generate HTML report
    await this.generateHTMLReport(results);
    
    return {
      json: path.join(this.outputPath, 'report.json'),
      html: path.join(this.outputPath, 'report.html')
    };
  }

  async generateJSONReport(results) {
    const jsonPath = path.join(this.outputPath, 'report.json');
    await fs.writeFile(jsonPath, JSON.stringify(results, null, 2));
  }

  async generateHTMLReport(results) {
    const htmlPath = path.join(this.outputPath, 'report.html');
    
    const totalChecks = results.passed.length + results.failed.length;
    const passRate = totalChecks > 0 
      ? Math.round((results.passed.length / totalChecks) * 100) 
      : 0;
    
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AutoQA Report - ${new Date(results.timestamp).toLocaleDateString()}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      background: #f5f7fa;
      color: #333;
      line-height: 1.6;
    }
    
    .container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 20px;
    }
    
    header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 40px 20px;
      margin-bottom: 30px;
    }
    
    header h1 {
      font-size: 2.5rem;
      margin-bottom: 10px;
    }
    
    header p {
      opacity: 0.9;
    }
    
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      margin-bottom: 30px;
    }
    
    .card {
      background: white;
      border-radius: 10px;
      padding: 25px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    }
    
    .card h3 {
      font-size: 0.9rem;
      color: #666;
      margin-bottom: 10px;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    
    .card .value {
      font-size: 2.5rem;
      font-weight: bold;
    }
    
    .card.passed .value { color: #22c55e; }
    .card.failed .value { color: #ef4444; }
    .card.warnings .value { color: #f59e0b; }
    .card.score .value { color: #667eea; }
    
    .progress-bar {
      width: 100%;
      height: 8px;
      background: #e5e7eb;
      border-radius: 4px;
      margin-top: 15px;
      overflow: hidden;
    }
    
    .progress-bar .fill {
      height: 100%;
      background: linear-gradient(90deg, #22c55e, #4ade80);
      border-radius: 4px;
      transition: width 0.5s ease;
    }
    
    .section {
      background: white;
      border-radius: 10px;
      padding: 25px;
      margin-bottom: 20px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    }
    
    .section h2 {
      font-size: 1.3rem;
      margin-bottom: 20px;
      padding-bottom: 10px;
      border-bottom: 2px solid #f0f0f0;
    }
    
    .check-item {
      display: flex;
      align-items: flex-start;
      padding: 15px;
      border-radius: 8px;
      margin-bottom: 10px;
    }
    
    .check-item.pass {
      background: #f0fdf4;
      border-left: 4px solid #22c55e;
    }
    
    .check-item.fail {
      background: #fef2f2;
      border-left: 4px solid #ef4444;
    }
    
    .check-item.warning {
      background: #fffbeb;
      border-left: 4px solid #f59e0b;
    }
    
    .check-item .icon {
      font-size: 1.2rem;
      margin-right: 15px;
    }
    
    .check-item .content {
      flex: 1;
    }
    
    .check-item .title {
      font-weight: 600;
      margin-bottom: 5px;
    }
    
    .check-item .description {
      font-size: 0.9rem;
      color: #666;
    }
    
    .check-item .details {
      margin-top: 10px;
      padding: 10px;
      background: rgba(0,0,0,0.05);
      border-radius: 5px;
      font-family: monospace;
      font-size: 0.85rem;
    }
    
    .screenshots {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 20px;
    }
    
    .screenshot {
      text-align: center;
    }
    
    .screenshot img {
      max-width: 100%;
      border-radius: 8px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.15);
    }
    
    .screenshot h4 {
      margin-top: 10px;
      color: #666;
    }
    
    .meta-info {
      display: flex;
      flex-wrap: wrap;
      gap: 20px;
      color: #666;
      font-size: 0.9rem;
    }
    
    .meta-info span {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    
    .category-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 20px;
    }
    
    .category-tab {
      padding: 8px 16px;
      background: #e5e7eb;
      border-radius: 20px;
      cursor: pointer;
      font-size: 0.9rem;
      transition: all 0.2s;
    }
    
    .category-tab:hover,
    .category-tab.active {
      background: #667eea;
      color: white;
    }
    
    .color-swatch {
      display: inline-block;
      width: 20px;
      height: 20px;
      border-radius: 4px;
      margin-right: 8px;
      vertical-align: middle;
      border: 1px solid rgba(0,0,0,0.1);
    }
    
    footer {
      text-align: center;
      padding: 30px;
      color: #666;
      font-size: 0.9rem;
    }
  </style>
</head>
<body>
  <header>
    <div class="container">
      <h1>🔍 AutoQA Report</h1>
      <p>Quality assurance analysis for ${results.url}</p>
      <div class="meta-info" style="margin-top: 20px; color: rgba(255,255,255,0.8);">
        <span>📅 ${new Date(results.timestamp).toLocaleString()}</span>
        <span>🎨 Design: ${results.designSpec?.name || 'Default Checks'}</span>
      </div>
    </div>
  </header>
  
  <div class="container">
    <div class="summary-cards">
      <div class="card score">
        <h3>Pass Rate</h3>
        <div class="value">${passRate}%</div>
        <div class="progress-bar">
          <div class="fill" style="width: ${passRate}%"></div>
        </div>
      </div>
      <div class="card passed">
        <h3>Passed</h3>
        <div class="value">${results.passed.length}</div>
      </div>
      <div class="card failed">
        <h3>Failed</h3>
        <div class="value">${results.failed.length}</div>
      </div>
      <div class="card warnings">
        <h3>Warnings</h3>
        <div class="value">${results.warnings.length}</div>
      </div>
    </div>
    
    ${results.failed.length > 0 ? `
    <div class="section">
      <h2>❌ Failed Checks</h2>
      ${results.failed.map(item => `
        <div class="check-item fail">
          <span class="icon">✗</span>
          <div class="content">
            <div class="title">${this.escapeHtml(item.name)}</div>
            <div class="description">${this.escapeHtml(item.message)}</div>
            ${item.details ? `<div class="details">${this.escapeHtml(JSON.stringify(item.details, null, 2))}</div>` : ''}
          </div>
        </div>
      `).join('')}
    </div>
    ` : ''}
    
    ${results.warnings.length > 0 ? `
    <div class="section">
      <h2>⚠️ Warnings</h2>
      ${results.warnings.map(item => `
        <div class="check-item warning">
          <span class="icon">⚠</span>
          <div class="content">
            <div class="title">${this.escapeHtml(item.name)}</div>
            <div class="description">${this.escapeHtml(item.message)}</div>
          </div>
        </div>
      `).join('')}
    </div>
    ` : ''}
    
    ${results.passed.length > 0 ? `
    <div class="section">
      <h2>✅ Passed Checks</h2>
      ${results.passed.slice(0, 20).map(item => `
        <div class="check-item pass">
          <span class="icon">✓</span>
          <div class="content">
            <div class="title">${this.escapeHtml(item.name)}</div>
            <div class="description">${this.escapeHtml(item.message)}</div>
          </div>
        </div>
      `).join('')}
      ${results.passed.length > 20 ? `<p style="color: #666; text-align: center; margin-top: 10px;">... and ${results.passed.length - 20} more passed checks</p>` : ''}
    </div>
    ` : ''}
    
    ${Object.keys(results.details).length > 0 ? `
    <div class="section">
      <h2>📊 Detailed Results by Category</h2>
      ${Object.entries(results.details).map(([category, data]) => `
        <details style="margin-bottom: 15px;">
          <summary style="cursor: pointer; font-weight: 600; padding: 10px; background: #f5f7fa; border-radius: 5px;">
            ${this.getCategoryIcon(category)} ${this.formatCategory(category)} 
            <span style="float: right; color: #666;">
              ${data.passed?.length || 0} passed, ${data.failed?.length || 0} failed
            </span>
          </summary>
          <div style="padding: 15px; border-left: 2px solid #e5e7eb; margin-left: 10px;">
            ${data.summary ? `<p style="margin-bottom: 10px;">${this.escapeHtml(data.summary)}</p>` : ''}
            ${data.items ? data.items.map(item => `
              <div style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;">
                ${this.escapeHtml(item.name)}: ${this.escapeHtml(item.status)}
              </div>
            `).join('') : ''}
          </div>
        </details>
      `).join('')}
    </div>
    ` : ''}
  </div>
  
  <footer>
    <p>Generated by AutoQA • ${new Date().toLocaleDateString()}</p>
  </footer>
</body>
</html>`;
    
    await fs.writeFile(htmlPath, html);
  }

  escapeHtml(text) {
    if (typeof text !== 'string') return text;
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  getCategoryIcon(category) {
    const icons = {
      colors: '🎨',
      typography: '📝',
      spacing: '📐',
      responsive: '📱',
      accessibility: '♿',
      images: '🖼️',
      links: '🔗',
      visual: '👁️',
      performance: '⚡'
    };
    return icons[category] || '📋';
  }

  formatCategory(category) {
    return category.charAt(0).toUpperCase() + category.slice(1).replace(/-/g, ' ');
  }
}
