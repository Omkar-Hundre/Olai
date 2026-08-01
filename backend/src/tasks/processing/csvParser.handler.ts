import { TaskHandler, TaskContext, TaskResponse } from '../index';
import { resolveFilePath } from '../../utils/fileResolver';
import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';
import * as XLSX from 'xlsx';

export class CsvParserHandler extends TaskHandler {
    readonly type = 'processing.csvParser';

    async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
        const startTime = this.startTime();
        const { selectedHeaders, rowFilter, filterColumn } = payload.settings || {};
        const files = payload.files || [];
        let allData: any[] = [];
        const logPrefix = `[CsvParser]`;

        // ─── 1. Content Extraction ───────────────────────────────────────────
        
        // Strategy A: Direct Input (Text or JSON Data)
        const inputText = payload.input?.text || (typeof payload.input?.data === 'string' ? payload.input.data : '');
        if (inputText && files.length === 0) {
            console.log(`${logPrefix} Parsing CSV/Excel from direct text input...`);
            try {
                // Try as CSV string first
                allData = parse(inputText, {
                    columns: true,
                    skip_empty_lines: true,
                    trim: true,
                    bom: true,
                    relax_column_count: true,
                    skip_records_with_error: true
                });
            } catch (e) {
                console.warn(`${logPrefix} Text input is not valid CSV, checking if it is JSON array...`);
                try {
                    const parsed = JSON.parse(inputText);
                    allData = Array.isArray(parsed) ? parsed : [parsed];
                } catch {
                    console.error(`${logPrefix} Could not parse direct text input as CSV or JSON.`);
                }
            }
        } 
        // Strategy B: File Input
        else if (files.length > 0) {
            for (const file of files) {
                const fp = resolveFilePath(file, logPrefix);
                if (!fp) {
                    console.warn(`${logPrefix} Could not resolve file path: ${file.name || file.url}`);
                    continue;
                }

                try {
                    const ext = path.extname(fp).toLowerCase();
                    let fileRows: any[] = [];

                    console.log(`${logPrefix} Parsing file [${ext}]: ${path.basename(fp)}`);

                    if (ext === '.csv') {
                        const content = fs.readFileSync(fp);
                        fileRows = parse(content, {
                            columns: true,
                            skip_empty_lines: true,
                            trim: true,
                            bom: true,
                            relax_column_count: true,
                            skip_records_with_error: true
                        });
                    } else if (ext === '.xlsx' || ext === '.xls') {
                        const workbook = XLSX.readFile(fp);
                        const sheetName = workbook.SheetNames[0];
                        const worksheet = workbook.Sheets[sheetName];
                        fileRows = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
                    } else {
                        console.warn(`${logPrefix} Unsupported file extension: ${ext}`);
                        continue;
                    }

                    allData = [...allData, ...fileRows];
                } catch (error: any) {
                    console.error(`${logPrefix} Error parsing ${fp}:`, error.message);
                }
            }
        }

        // ─── Filtering ────────────────────────────────────────────────────────
        console.log(`${logPrefix} Total rows before filtering: ${allData.length}`);

        // 1. Column Filtering (Headers)
        if (selectedHeaders && selectedHeaders.trim().length > 0) {
            const headersToKeep = selectedHeaders.split(',').map((h: string) => h.trim().toLowerCase());
            console.log(`${logPrefix} Filtering columns: ${headersToKeep.join(', ')}`);
            
            allData = allData.map(row => {
                const filteredRow: any = {};
                Object.keys(row).forEach(key => {
                    const cleanKey = key.trim().toLowerCase();
                    if (headersToKeep.includes(cleanKey)) {
                        filteredRow[key] = row[key];
                    }
                });
                // If the user specified headers, but we found none in this row, result might be {}
                return filteredRow;
            });
        }

        // 2. Row Filtering
        if (rowFilter && rowFilter.trim().length > 0) {
            const searchTerm = rowFilter.trim().toLowerCase();
            const targetCol = filterColumn ? filterColumn.trim().toLowerCase() : null;
            console.log(`${logPrefix} Applying row filter: "${searchTerm}"${targetCol ? ` in column "${targetCol}"` : ''}`);

            allData = allData.filter(row => {
                if (targetCol) {
                    // Search in specific column (case-insensitive key match)
                    const colKey = Object.keys(row).find(k => k.trim().toLowerCase() === targetCol);
                    if (colKey) {
                        const val = String(row[colKey] || '').toLowerCase();
                        return val.includes(searchTerm);
                    }
                    return false;
                } else {
                    // Search in all columns
                    return Object.values(row).some(val => 
                        String(val || '').toLowerCase().includes(searchTerm)
                    );
                }
            });
        }

        console.log(`${logPrefix} Total rows after filtering: ${allData.length}`);

        // Generate CSV text representation for easier forwarding
        let csvText = '';
        if (allData.length > 0) {
            const headers = Object.keys(allData[0]);
            csvText = headers.join(',') + '\n';
            csvText += allData.map(row => 
                headers.map(h => {
                    const val = String(row[h] || '');
                    return val.includes(',') ? `"${val.replace(/"/g, '""')}"` : val;
                }).join(',')
            ).join('\n');
        }

        return {
            success: true,
            data: allData,
            text: csvText, // Return raw CSV text too
            executionTime: this.endTime(startTime)
        };
    }
}
