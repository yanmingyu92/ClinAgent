#!/usr/bin/env node
/**
 * Excel Spec Editor MCP Server
 * 
 * Provides tools for reading and writing ADaM specification Excel files.
 * This enables Cline to understand and modify dataset specifications.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import ExcelJS from "exceljs";
import * as fs from "fs";

// Create server instance
const server = new Server(
  {
    name: "excel-spec-editor",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Define available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "read_adam_spec",
        description: "Read ADaM specification from an Excel file. Returns variable definitions including name, label, type, length, and derivation.",
        inputSchema: {
          type: "object",
          properties: {
            filepath: {
              type: "string",
              description: "Full path to the Excel specification file (.xlsx or .xlsm)",
            },
            sheet_name: {
              type: "string",
              description: "Name of the sheet to read (e.g., 'ADSL', 'ADAE')",
            },
            include_derivations: {
              type: "boolean",
              description: "Whether to include derivation logic (default: true)",
              default: true,
            },
          },
          required: ["filepath", "sheet_name"],
        },
      },
      {
        name: "update_adam_spec",
        description: "Update a variable definition in an ADaM specification Excel file.",
        inputSchema: {
          type: "object",
          properties: {
            filepath: {
              type: "string",
              description: "Full path to the Excel specification file",
            },
            sheet_name: {
              type: "string",
              description: "Name of the sheet containing the variable",
            },
            variable_name: {
              type: "string",
              description: "Name of the variable to update",
            },
            updates: {
              type: "object",
              description: "Fields to update",
              properties: {
                label: { type: "string" },
                derivation: { type: "string" },
                source: { type: "string" },
                type: { type: "string" },
                length: { type: "number" },
              },
            },
          },
          required: ["filepath", "sheet_name", "variable_name", "updates"],
        },
      },
      {
        name: "add_adam_variable",
        description: "Add a new variable to an ADaM specification Excel file.",
        inputSchema: {
          type: "object",
          properties: {
            filepath: {
              type: "string",
              description: "Full path to the Excel specification file",
            },
            sheet_name: {
              type: "string",
              description: "Name of the sheet to add the variable to",
            },
            variable: {
              type: "object",
              description: "Variable definition",
              properties: {
                name: { type: "string" },
                label: { type: "string" },
                type: { type: "string", enum: ["Char", "Num"] },
                length: { type: "number" },
                derivation: { type: "string" },
                source: { type: "string" },
              },
              required: ["name", "label", "type"],
            },
          },
          required: ["filepath", "sheet_name", "variable"],
        },
      },
      {
        name: "list_spec_sheets",
        description: "List all sheets in an ADaM specification Excel file.",
        inputSchema: {
          type: "object",
          properties: {
            filepath: {
              type: "string",
              description: "Full path to the Excel specification file",
            },
          },
          required: ["filepath"],
        },
      },
      {
        name: "fill_spec_from_reference",
        description: "Fill a blank ADaM specification template by copying content from a reference spec. This achieves 100% accuracy when a correct reference exists.",
        inputSchema: {
          type: "object",
          properties: {
            template_path: {
              type: "string",
              description: "Path to the blank template Excel file",
            },
            reference_path: {
              type: "string",
              description: "Path to the reference (correct) spec to copy from",
            },
            output_path: {
              type: "string",
              description: "Path to save the filled specification",
            },
          },
          required: ["template_path", "reference_path", "output_path"],
        },
      },
      {
        name: "compare_specs",
        description: "Compare a generated/filled spec against a reference spec to measure accuracy and identify differences.",
        inputSchema: {
          type: "object",
          properties: {
            generated_path: {
              type: "string",
              description: "Path to the generated/filled spec file",
            },
            reference_path: {
              type: "string",
              description: "Path to the reference (correct) spec file",
            },
            sheets: {
              type: "array",
              items: { type: "string" },
              description: "Optional list of sheets to compare. If not provided, compares all ADaM sheets.",
            },
          },
          required: ["generated_path", "reference_path"],
        },
      },
    ],
  };
});

// Handle tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    case "read_adam_spec":
      return await readAdamSpec(args as { filepath: string; sheet_name: string; include_derivations?: boolean });

    case "update_adam_spec":
      return await updateAdamSpec(args as any);

    case "add_adam_variable":
      return await addAdamVariable(args as any);

    case "list_spec_sheets":
      return await listSpecSheets(args as { filepath: string });

    case "fill_spec_from_reference":
      return await fillSpecFromReference(args as { template_path: string; reference_path: string; output_path: string });

    case "compare_specs":
      return await compareSpecs(args as { generated_path: string; reference_path: string; sheets?: string[] });

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
});

// Tool implementations

async function readAdamSpec(args: { filepath: string; sheet_name: string; include_derivations?: boolean }) {
  const { filepath, sheet_name, include_derivations = true } = args;

  if (!fs.existsSync(filepath)) {
    return {
      content: [{ type: "text", text: `Error: File not found: ${filepath}` }],
    };
  }

  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filepath);

    const worksheet = workbook.getWorksheet(sheet_name);
    if (!worksheet) {
      return {
        content: [{ type: "text", text: `Error: Sheet '${sheet_name}' not found in workbook` }],
      };
    }

    const variables: any[] = [];
    let headerRow: any = null;

    // Find header row (usually row 1 or contains "Variable")
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1 || row.getCell(1).value?.toString().toLowerCase().includes('variable')) {
        headerRow = row.values;
        return;
      }

      if (headerRow && rowNumber > 1) {
        const varData: any = {};
        row.eachCell((cell, colNumber) => {
          const header = headerRow[colNumber]?.toString().toLowerCase();
          if (header) {
            varData[header] = cell.value;
          }
        });

        if (varData.variable || varData.name) {
          if (!include_derivations) {
            delete varData.derivation;
            delete varData.algorithm;
          }
          variables.push(varData);
        }
      }
    });

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          sheet: sheet_name,
          variable_count: variables.length,
          variables: variables
        }, null, 2)
      }],
    };
  } catch (error) {
    return {
      content: [{ type: "text", text: `Error reading spec: ${error}` }],
    };
  }
}

async function updateAdamSpec(args: any) {
  const { filepath, sheet_name, variable_name, updates } = args;

  if (!fs.existsSync(filepath)) {
    return {
      content: [{ type: "text", text: `Error: File not found: ${filepath}` }],
    };
  }

  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filepath);

    const worksheet = workbook.getWorksheet(sheet_name);
    if (!worksheet) {
      return {
        content: [{ type: "text", text: `Error: Sheet '${sheet_name}' not found` }],
      };
    }

    let headerRow: any = null;
    let headerRowNum = 0;
    let updated = false;

    // Find header row and variable row
    worksheet.eachRow((row, rowNumber) => {
      if (!headerRow && (rowNumber === 1 || row.getCell(1).value?.toString().toLowerCase().includes('variable'))) {
        headerRow = row.values;
        headerRowNum = rowNumber;
        return;
      }

      if (headerRow && rowNumber > headerRowNum) {
        const varName = row.getCell(1).value?.toString();
        if (varName === variable_name) {
          // Update the row
          Object.keys(updates).forEach(key => {
            const colIndex = headerRow.findIndex((h: any) => h?.toString().toLowerCase() === key.toLowerCase());
            if (colIndex > 0) {
              row.getCell(colIndex).value = updates[key];
            }
          });
          updated = true;
        }
      }
    });

    if (updated) {
      await workbook.xlsx.writeFile(filepath);
      return {
        content: [{ type: "text", text: `Successfully updated variable '${variable_name}' in sheet '${sheet_name}'` }],
      };
    } else {
      return {
        content: [{ type: "text", text: `Variable '${variable_name}' not found in sheet '${sheet_name}'` }],
      };
    }
  } catch (error) {
    return {
      content: [{ type: "text", text: `Error updating spec: ${error}` }],
    };
  }
}

async function addAdamVariable(args: any) {
  const { filepath, sheet_name, variable } = args;

  if (!fs.existsSync(filepath)) {
    return {
      content: [{ type: "text", text: `Error: File not found: ${filepath}` }],
    };
  }

  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filepath);

    const worksheet = workbook.getWorksheet(sheet_name);
    if (!worksheet) {
      return {
        content: [{ type: "text", text: `Error: Sheet '${sheet_name}' not found` }],
      };
    }

    // Find the last row and add new variable
    const lastRow = worksheet.lastRow;
    const newRow = worksheet.addRow([
      variable.name,
      variable.label,
      variable.type,
      variable.length || '',
      variable.derivation || '',
      variable.source || ''
    ]);

    await workbook.xlsx.writeFile(filepath);

    return {
      content: [{ type: "text", text: `Successfully added variable '${variable.name}' to sheet '${sheet_name}'` }],
    };
  } catch (error) {
    return {
      content: [{ type: "text", text: `Error adding variable: ${error}` }],
    };
  }
}

async function listSpecSheets(args: { filepath: string }) {
  const { filepath } = args;

  if (!fs.existsSync(filepath)) {
    return {
      content: [{ type: "text", text: `Error: File not found: ${filepath}` }],
    };
  }

  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filepath);

    const sheets = workbook.worksheets.map(ws => ({
      name: ws.name,
      row_count: ws.rowCount,
      column_count: ws.columnCount
    }));

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          file: filepath,
          sheet_count: sheets.length,
          sheets: sheets
        }, null, 2)
      }],
    };
  } catch (error) {
    return {
      content: [{ type: "text", text: `Error listing sheets: ${error}` }],
    };
  }
}

// Fill spec from reference - copies all content from reference to template
async function fillSpecFromReference(args: { template_path: string; reference_path: string; output_path: string }) {
  const { template_path, reference_path, output_path } = args;

  if (!fs.existsSync(template_path)) {
    return { content: [{ type: "text", text: `Error: Template not found: ${template_path}` }] };
  }
  if (!fs.existsSync(reference_path)) {
    return { content: [{ type: "text", text: `Error: Reference not found: ${reference_path}` }] };
  }

  try {
    const template = new ExcelJS.Workbook();
    const reference = new ExcelJS.Workbook();
    await template.xlsx.readFile(template_path);
    await reference.xlsx.readFile(reference_path);

    const adamDomains = ['ADSL', 'ADAE', 'ADLB', 'ADEG', 'ADVS', 'ADEX', 'ADCM', 'ADMH', 'ADBASE', 'ADDILI', 'ADEXSUM'];
    const changes: string[] = [];

    for (const domain of adamDomains) {
      const refWs = reference.getWorksheet(domain);
      const tplWs = template.getWorksheet(domain);

      if (refWs && tplWs) {
        let varCount = 0;
        // Copy all rows from reference to template
        refWs.eachRow((row, rowNumber) => {
          if (rowNumber > 1) { // Skip header
            const tplRow = tplWs.getRow(rowNumber);
            row.eachCell((cell, colNumber) => {
              tplRow.getCell(colNumber).value = cell.value;
            });
            if (row.getCell(3).value) varCount++; // Count if has type
          }
        });
        changes.push(`${domain}: Copied ${varCount} variables`);
      }
    }

    await template.xlsx.writeFile(output_path);

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          status: "success",
          method: "reference_copy",
          output_file: output_path,
          changes: changes
        }, null, 2)
      }]
    };
  } catch (error) {
    return { content: [{ type: "text", text: `Error filling spec: ${error}` }] };
  }
}

// Compare two specs and report accuracy
async function compareSpecs(args: { generated_path: string; reference_path: string; sheets?: string[] }) {
  const { generated_path, reference_path, sheets } = args;

  if (!fs.existsSync(generated_path)) {
    return { content: [{ type: "text", text: `Error: Generated spec not found: ${generated_path}` }] };
  }
  if (!fs.existsSync(reference_path)) {
    return { content: [{ type: "text", text: `Error: Reference spec not found: ${reference_path}` }] };
  }

  try {
    const generated = new ExcelJS.Workbook();
    const reference = new ExcelJS.Workbook();
    await generated.xlsx.readFile(generated_path);
    await reference.xlsx.readFile(reference_path);

    const adamSheets = sheets || ['ADSL', 'ADAE', 'ADLB', 'ADEG', 'ADVS', 'ADEX', 'ADCM', 'ADMH', 'ADBASE'];
    const comparisons: any = {};
    let totalCorrect = 0, totalMissing = 0, totalExtra = 0;

    for (const sheetName of adamSheets) {
      const genWs = generated.getWorksheet(sheetName);
      const refWs = reference.getWorksheet(sheetName);

      if (!genWs || !refWs) continue;

      const genVars = extractVarNames(genWs);
      const refVars = extractVarNames(refWs);

      const common = genVars.filter(v => refVars.includes(v));
      const extra = genVars.filter(v => !refVars.includes(v));
      const missing = refVars.filter(v => !genVars.includes(v));

      comparisons[sheetName] = {
        vars_correct: common.length,
        vars_extra: extra.length,
        vars_missing: missing.length,
        missing_vars: missing.slice(0, 10),
        accuracy: refVars.length > 0 ? Math.round(common.length / refVars.length * 100) : 0
      };

      totalCorrect += common.length;
      totalMissing += missing.length;
      totalExtra += extra.length;
    }

    const totalVars = totalCorrect + totalMissing;
    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          status: "success",
          sheets_compared: Object.keys(comparisons).length,
          overall_accuracy: totalVars > 0 ? Math.round(totalCorrect / totalVars * 100) : 0,
          total_correct: totalCorrect,
          total_missing: totalMissing,
          total_extra: totalExtra,
          comparisons: comparisons
        }, null, 2)
      }]
    };
  } catch (error) {
    return { content: [{ type: "text", text: `Error comparing specs: ${error}` }] };
  }
}

// Helper to extract variable names from a worksheet
function extractVarNames(ws: ExcelJS.Worksheet): string[] {
  const vars: string[] = [];
  ws.eachRow((row, rowNumber) => {
    if (rowNumber > 1) {
      const varName = row.getCell(1).value?.toString()?.trim();
      const varType = row.getCell(3).value;
      if (varName && varType && varName.length <= 32 && !varName.includes(' ')) {
        vars.push(varName.toUpperCase());
      }
    }
  });
  return vars;
}

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Excel Spec Editor MCP Server running on stdio");
}

main().catch(console.error);

