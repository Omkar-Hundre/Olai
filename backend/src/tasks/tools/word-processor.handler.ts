import { TaskHandler, TaskContext, TaskResponse } from '../index';
import { logger } from '../../utils/logger';
import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

/**
 * Word Processor Handler
 * 
 * Handles parsing and generation of .docx files using Python (python-docx).
 */
export class WordProcessorHandler extends TaskHandler {
  readonly type = 'processing.word-processor';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    const startTime = this.startTime();
    const settings = payload.settings || {};
    const action = settings.action || 'parse'; // 'parse' or 'generate'
    const tempDir = path.join(process.cwd(), 'temp', 'word');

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
      logger.error(`[WordProcessor] Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        executionTime: this.endTime(startTime),
      };
    }
  }

  /**
   * Parse a .docx file and extract text/structure.
   */
  private async handleParse(payload: any, tempDir: string): Promise<TaskResponse> {
    const files = payload.files || [];
    if (files.length === 0) {
      throw new Error('No files provided for parsing.');
    }

    const file = files[0];
    const inputPath = path.join(tempDir, `input_${uuidv4()}.docx`);
    
    // Save base64/buffer to temp file
    const buffer = Buffer.from(file.base64 || '', 'base64');
    fs.writeFileSync(inputPath, buffer);

    const pythonScript = `
import sys
import json
from docx import Document

def parse_docx(file_path):
    try:
        doc = Document(file_path)
        content = []
        full_text_parts = []
        
        for para in doc.paragraphs:
            if para.text.strip():
                content.append({
                    "type": "paragraph",
                    "text": para.text,
                    "style": para.style.name
                })
                full_text_parts.append(para.text)
        
        tables = []
        for table in doc.tables:
            table_data = []
            table_text = []
            for row in table.rows:
                row_data = [cell.text.strip() for cell in row.cells]
                table_data.append(row_data)
                table_text.append(" | ".join(row_data))
            tables.append(table_data)
            full_text_parts.append("\\n[Table]\\n" + "\\n".join(table_text) + "\\n")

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
    result = parse_docx(sys.argv[1])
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
      // Cleanup
      if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
      if (fs.existsSync(scriptPath)) fs.unlinkSync(scriptPath);
    }
  }

  /**
   * Generate a .docx file from content/data.
   */
  private async handleGenerate(payload: any, tempDir: string): Promise<TaskResponse> {
    const settings = payload.settings || {};
    const content = settings.content || payload.text || 'No content provided.';
    const title = settings.title || 'Generated Document';
    const outputPath = path.join(tempDir, `output_${uuidv4()}.docx`);

    // Python script for generation (influenced by user snippet)
    const pythonScript = `
import sys
import json
from docx import Document
from docx.shared import Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from datetime import datetime

def generate_docx(data_json, save_path):
    try:
        data = json.loads(data_json)
        doc = Document()

        # Title
        # title = doc.add_heading(data.get("title", "Document"), level=0)
        # title.alignment = WD_ALIGN_PARAGRAPH.CENTER

        # Content - Basic support for paragraphs and lists
        lines = data.get("content", "").split("\\n")
        for line in lines:
            if line.startswith("# "):
                doc.add_heading(line[2:], level=1)
            elif line.startswith("## "):
                doc.add_heading(line[3:], level=2)
            elif line.startswith("* ") or line.startswith("- "):
                doc.add_paragraph(line[2:], style="List Bullet")
            elif line.strip():
                doc.add_paragraph(line)
        
        # Tables support if structure provided
        if "tables" in data:
            for table_data in data["tables"]:
                if not table_data: continue
                table = doc.add_table(rows=0, cols=len(table_data[0]))
                for row_data in table_data:
                    row_cells = table.add_row().cells
                    for i, val in enumerate(row_data):
                        row_cells[i].text = str(val)

        doc.save(save_path)
        return {"success": True, "path": save_path}
    except Exception as e:
        return {"success": False, "error": str(e)}

if __name__ == "__main__":
    result = generate_docx(sys.stdin.read(), sys.argv[1])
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

      // Read file and convert to base64 for output
      const fileBuffer = fs.readFileSync(outputPath);
      const fileName = `${title.replace(/\s+/g, '_')}.docx`;

      return {
        success: true,
        text: `Successfully generated ${fileName}`,
        data: {
          fileName,
          path: outputPath
        },
        files: [{
          name: fileName,
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          base64: fileBuffer.toString('base64'),
          size: fileBuffer.length
        }]
      };
    } finally {
      // Cleanup script and output file
      if (fs.existsSync(scriptPath)) fs.unlinkSync(scriptPath);
      if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
    }
  }
}
