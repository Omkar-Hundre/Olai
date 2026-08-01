import { TaskHandler, TaskContext, TaskResponse } from '../index';
import { logger } from '../../utils/logger';
import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

/**
 * PDF Processor Handler
 * 
 * Handles parsing and generation of .pdf files using Python (pdfplumber and reportlab).
 */
export class PdfProcessorHandler extends TaskHandler {
  readonly type = 'processing.pdf-processor';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    const startTime = this.startTime();
    const settings = payload.settings || {};
    const action = settings.action || 'parse'; // 'parse' or 'generate'
    const tempDir = path.join(process.cwd(), 'temp', 'pdf');

    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    try {
      if (action === 'parse') {
        return await this.handleParse(payload, tempDir);
      } else if (action === 'generate') {
        return await this.handleGenerate(payload, tempDir);
      } else {
        throw new Error(`Unknown action: ${action}`);
      }
    } catch (error: any) {
      logger.error(`[PdfProcessor] Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        executionTime: this.endTime(startTime),
      };
    }
  }

  /**
   * Parse a .pdf file and extract text/tables.
   */
  private async handleParse(payload: any, tempDir: string): Promise<TaskResponse> {
    const files = payload.files || [];
    if (files.length === 0) {
      throw new Error('No files provided for parsing.');
    }

    const file = files[0];
    const inputPath = path.join(tempDir, `input_${uuidv4()}.pdf`);
    
    // Save base64/buffer to temp file
    const buffer = Buffer.from(file.base64 || '', 'base64');
    fs.writeFileSync(inputPath, buffer);

    const pythonScript = `
import sys
import json
import pdfplumber

def parse_pdf(file_path):
    try:
        content = []
        full_text_parts = []
        tables = []
        
        with pdfplumber.open(file_path) as pdf:
            for page_num, page in enumerate(pdf.pages):
                text = page.extract_text()
                if text:
                    full_text_parts.append(text)
                    content.append({
                        "type": "page_text",
                        "page": page_num + 1,
                        "text": text
                    })
                
                # Extract tables
                page_tables = page.extract_tables()
                for table in page_tables:
                    # Filter out empty rows/cols
                    clean_table = [[str(cell) if cell is not None else "" for cell in row] for row in table if any(row)]
                    if clean_table:
                        tables.append(clean_table)
                        table_text = [" | ".join(row) for row in clean_table]
                        full_text_parts.append("\\n[Table - Page " + str(page_num + 1) + "]\\n" + "\\n".join(table_text) + "\\n")

        final_text = "\\n\\n".join(full_text_parts)
        if not final_text.strip():
            final_text = "No readable text content found in document."

        return {
            "success": True,
            "text": final_text,
            "structure": content,
            "tables": tables
        }
    except Exception as e:
        return {"success": False, "error": str(e)}

if __name__ == "__main__":
    result = parse_pdf(sys.argv[1])
    print(json.dumps(result))
`;

    const scriptPath = path.join(tempDir, `parse_${uuidv4()}.py`);
    fs.writeFileSync(scriptPath, pythonScript);

    try {
      const output = execSync(`python "${scriptPath}" "${inputPath}"`, { encoding: 'utf8' });
      const result = JSON.parse(output);

      if (!result.success) throw new Error(result.error);

      return {
        success: true,
        text: result.text,
        data: {
          structure: result.structure,
          tables: result.tables
        }
      };
    } finally {
      if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
      if (fs.existsSync(scriptPath)) fs.unlinkSync(scriptPath);
    }
  }

  /**
   * Generate a .pdf file from content/data.
   */
  private async handleGenerate(payload: any, tempDir: string): Promise<TaskResponse> {
    const settings = payload.settings || {};
    const content = settings.content || payload.text || 'No content provided.';
    const title = settings.title || 'Generated Document';
    const outputPath = path.join(tempDir, `output_${uuidv4()}.pdf`);

    const pythonScript = `
import sys
import json
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

def generate_pdf(data_json, save_path):
    try:
        data = json.loads(data_json)
        doc = SimpleDocTemplate(save_path, pagesize=letter)
        styles = getSampleStyleSheet()
        elements = []

        # Custom Styles
        title_style = styles['Title']
        h1_style = styles['Heading1']
        h2_style = styles['Heading2']
        body_style = styles['BodyText']
        bullet_style = ParagraphStyle('Bullet', parent=body_style, leftIndent=20, bulletIndent=10, bulletText='•')

        # Content Handling
        lines = data.get("content", "").split("\\n")
        for line in lines:
            line = line.strip()
            if not line:
                elements.append(Spacer(1, 12))
                continue
                
            if line.startswith("# "):
                elements.append(Paragraph(line[2:], h1_style))
                elements.append(Spacer(1, 10))
            elif line.startswith("## "):
                elements.append(Paragraph(line[3:], h2_style))
                elements.append(Spacer(1, 8))
            elif line.startswith("* ") or line.startswith("- "):
                elements.append(Paragraph(line[2:], bullet_style))
            else:
                elements.append(Paragraph(line, body_style))
                elements.append(Spacer(1, 6))
        
        # Tables support
        if "tables" in data and data["tables"]:
            for table_data in data["tables"]:
                if not table_data: continue
                t = Table(table_data)
                t.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                    ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                    ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                    ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                    ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                    ('GRID', (0, 0), (-1, -1), 1, colors.black)
                ]))
                elements.append(Spacer(1, 12))
                elements.append(t)

        doc.build(elements)
        return {"success": True, "path": save_path}
    except Exception as e:
        return {"success": False, "error": str(e)}

if __name__ == "__main__":
    result = generate_pdf(sys.stdin.read(), sys.argv[1])
    print(json.dumps(result))
`;

    const scriptPath = path.join(tempDir, `gen_${uuidv4()}.py`);
    fs.writeFileSync(scriptPath, pythonScript);

    const inputData = JSON.stringify({
      title: title,
      content: content,
      tables: settings.tables || []
    });

    try {
      const output = execSync(`python "${scriptPath}" "${outputPath}"`, { 
        input: inputData,
        encoding: 'utf8' 
      });
      const result = JSON.parse(output);

      if (!result.success) throw new Error(result.error);

      const fileBuffer = fs.readFileSync(outputPath);
      const fileName = `${title.replace(/\s+/g, '_')}.pdf`;

      return {
        success: true,
        text: `Successfully generated ${fileName}`,
        data: {
          fileName,
          path: outputPath
        },
        files: [{
          name: fileName,
          type: 'application/pdf',
          base64: fileBuffer.toString('base64'),
          size: fileBuffer.length
        }]
      };
    } finally {
      if (fs.existsSync(scriptPath)) fs.unlinkSync(scriptPath);
      if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
    }
  }
}
