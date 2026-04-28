#!/usr/bin/env node
/**
 * RTF Comparator MCP Server
 * 
 * Provides tools for comparing RTF output files for QC validation.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import * as fs from "fs";

// Create server instance
const server = new Server(
  {
    name: "rtf-comparator",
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
        name: "compare_rtf_files",
        description: "Compare two RTF files and identify differences. Useful for QC validation of TLF outputs.",
        inputSchema: {
          type: "object",
          properties: {
            production_path: {
              type: "string",
              description: "Path to the production RTF file",
            },
            qc_path: {
              type: "string",
              description: "Path to the QC RTF file",
            },
            ignore_whitespace: {
              type: "boolean",
              description: "Ignore whitespace differences (default: true)",
              default: true,
            },
            ignore_headers: {
              type: "boolean",
              description: "Ignore header/footer differences (default: false)",
              default: false,
            },
          },
          required: ["production_path", "qc_path"],
        },
      },
      {
        name: "extract_rtf_content",
        description: "Extract plain text content from an RTF file.",
        inputSchema: {
          type: "object",
          properties: {
            filepath: {
              type: "string",
              description: "Path to the RTF file",
            },
          },
          required: ["filepath"],
        },
      },
      {
        name: "extract_rtf_tables",
        description: "Extract table data from an RTF file as structured JSON.",
        inputSchema: {
          type: "object",
          properties: {
            filepath: {
              type: "string",
              description: "Path to the RTF file",
            },
          },
          required: ["filepath"],
        },
      },
    ],
  };
});

// Handle tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    case "compare_rtf_files":
      return await compareRtfFiles(args as any);
    case "extract_rtf_content":
      return await extractRtfContent(args as any);
    case "extract_rtf_tables":
      return await extractRtfTables(args as any);
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
});

/**
 * Simple RTF to text conversion (strips RTF control codes)
 */
function rtfToText(rtf: string): string {
  // Remove RTF header and control words
  let text = rtf
    .replace(/\\par[d]?/g, "\n")
    .replace(/\{\\[^{}]+\}/g, "")
    .replace(/\\[a-z]+\d* ?/gi, "")
    .replace(/[{}]/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n");
  return text.trim();
}

async function compareRtfFiles(args: { production_path: string; qc_path: string; ignore_whitespace?: boolean }) {
  const { production_path, qc_path, ignore_whitespace = true } = args;

  if (!fs.existsSync(production_path)) {
    return { content: [{ type: "text", text: `Error: Production file not found: ${production_path}` }] };
  }
  if (!fs.existsSync(qc_path)) {
    return { content: [{ type: "text", text: `Error: QC file not found: ${qc_path}` }] };
  }

  let prodText = rtfToText(fs.readFileSync(production_path, "utf-8"));
  let qcText = rtfToText(fs.readFileSync(qc_path, "utf-8"));

  if (ignore_whitespace) {
    prodText = prodText.replace(/\s+/g, " ").trim();
    qcText = qcText.replace(/\s+/g, " ").trim();
  }

  const match = prodText === qcText;
  
  return {
    content: [{
      type: "text",
      text: JSON.stringify({
        match,
        production_length: prodText.length,
        qc_length: qcText.length,
        message: match ? "Files match!" : "Files differ - manual review recommended",
      }, null, 2),
    }],
  };
}

async function extractRtfContent(args: { filepath: string }) {
  if (!fs.existsSync(args.filepath)) {
    return { content: [{ type: "text", text: `Error: File not found: ${args.filepath}` }] };
  }
  const text = rtfToText(fs.readFileSync(args.filepath, "utf-8"));
  return { content: [{ type: "text", text }] };
}

async function extractRtfTables(args: { filepath: string }) {
  if (!fs.existsSync(args.filepath)) {
    return { content: [{ type: "text", text: `Error: File not found: ${args.filepath}` }] };
  }

  const rtfContent = fs.readFileSync(args.filepath, "utf-8");

  // Extract table rows (simplified - looks for \trowd ... \row patterns)
  const tablePattern = /\\trowd[^\\]*(?:\\cell[^\\]*)+\\row/g;
  const matches = rtfContent.match(tablePattern);

  if (!matches || matches.length === 0) {
    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          tables_found: 0,
          message: "No tables detected in RTF file"
        }, null, 2)
      }]
    };
  }

  const tables = matches.map((tableRow, idx) => {
    // Extract cell content (very basic)
    const cells = tableRow.match(/([^\\]+)\\cell/g) || [];
    const cellData = cells.map(c => c.replace(/\\cell/g, "").trim());

    return {
      row_index: idx,
      cell_count: cellData.length,
      cells: cellData
    };
  });

  return {
    content: [{
      type: "text",
      text: JSON.stringify({
        tables_found: tables.length,
        tables: tables.slice(0, 20), // Limit to first 20 rows
        note: "This is a simplified extraction. For complex tables, manual review recommended."
      }, null, 2)
    }]
  };
}

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("RTF Comparator MCP Server running on stdio");
}

main().catch(console.error);

