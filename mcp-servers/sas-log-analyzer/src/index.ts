#!/usr/bin/env node
/**
 * SAS Log Analyzer MCP Server
 * 
 * Provides tools for parsing and analyzing SAS log files.
 * Extracts errors, warnings, and notes with context.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import * as fs from "fs";
import * as path from "path";

// SAS log patterns
const LOG_PATTERNS = {
  ERROR: /^ERROR[:\s]/i,
  WARNING: /^WARNING[:\s]/i,
  NOTE: /^NOTE[:\s]/i,
  // Common important notes
  OBSERVATIONS: /NOTE:\s+There were (\d+) observations read/i,
  CREATED: /NOTE:\s+The data set .+ has (\d+) observations/i,
  MERGE_ISSUE: /NOTE:\s+MERGE statement has more than one data set/i,
  UNINITIALIZED: /NOTE:\s+Variable .+ is uninitialized/i,
};

interface LogIssue {
  severity: "ERROR" | "WARNING" | "NOTE";
  line_number: number;
  message: string;
  context: string[];
}

// Create server instance
const server = new Server(
  {
    name: "sas-log-analyzer",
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
        name: "analyze_sas_log",
        description: "Parse a SAS log file and extract errors, warnings, and important notes with surrounding context.",
        inputSchema: {
          type: "object",
          properties: {
            filepath: {
              type: "string",
              description: "Full path to the .log file",
            },
            severity_filter: {
              type: "array",
              items: { type: "string", enum: ["ERROR", "WARNING", "NOTE"] },
              description: "Filter by severity levels (default: ERROR, WARNING)",
              default: ["ERROR", "WARNING"],
            },
            context_lines: {
              type: "number",
              description: "Number of context lines before/after each issue (default: 3)",
              default: 3,
            },
          },
          required: ["filepath"],
        },
      },
      {
        name: "batch_analyze_logs",
        description: "Analyze multiple SAS log files in a directory and return a summary.",
        inputSchema: {
          type: "object",
          properties: {
            directory: {
              type: "string",
              description: "Directory containing .log files",
            },
            pattern: {
              type: "string",
              description: "File pattern to match (default: *.log)",
              default: "*.log",
            },
            severity_filter: {
              type: "array",
              items: { type: "string", enum: ["ERROR", "WARNING", "NOTE"] },
              default: ["ERROR", "WARNING"],
            },
          },
          required: ["directory"],
        },
      },
      {
        name: "get_log_summary",
        description: "Get a quick summary of a SAS log: total errors, warnings, observations read/written.",
        inputSchema: {
          type: "object",
          properties: {
            filepath: {
              type: "string",
              description: "Full path to the .log file",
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
    case "analyze_sas_log":
      return await analyzeSasLog(args as any);
    case "batch_analyze_logs":
      return await batchAnalyzeLogs(args as any);
    case "get_log_summary":
      return await getLogSummary(args as any);
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
});

async function analyzeSasLog(args: { filepath: string; severity_filter?: string[]; context_lines?: number }) {
  const { filepath, severity_filter = ["ERROR", "WARNING"], context_lines = 3 } = args;
  
  if (!fs.existsSync(filepath)) {
    return { content: [{ type: "text", text: `Error: File not found: ${filepath}` }] };
  }

  const content = fs.readFileSync(filepath, "utf-8");
  const lines = content.split("\n");
  const issues: LogIssue[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let severity: "ERROR" | "WARNING" | "NOTE" | null = null;

    if (LOG_PATTERNS.ERROR.test(line)) severity = "ERROR";
    else if (LOG_PATTERNS.WARNING.test(line)) severity = "WARNING";
    else if (LOG_PATTERNS.NOTE.test(line) && severity_filter.includes("NOTE")) severity = "NOTE";

    if (severity && severity_filter.includes(severity)) {
      const start = Math.max(0, i - context_lines);
      const end = Math.min(lines.length - 1, i + context_lines);
      issues.push({
        severity,
        line_number: i + 1,
        message: line.trim(),
        context: lines.slice(start, end + 1),
      });
    }
  }

  return {
    content: [{
      type: "text",
      text: JSON.stringify({ filepath, total_issues: issues.length, issues }, null, 2),
    }],
  };
}

async function batchAnalyzeLogs(args: { directory: string; pattern?: string; severity_filter?: string[] }) {
  const { directory, pattern = "*.log", severity_filter = ["ERROR", "WARNING"] } = args;

  if (!fs.existsSync(directory)) {
    return { content: [{ type: "text", text: `Error: Directory not found: ${directory}` }] };
  }

  const files = fs.readdirSync(directory).filter(f => f.endsWith(".log"));
  const results: any[] = [];

  for (const file of files) {
    const filepath = path.join(directory, file);
    const content = fs.readFileSync(filepath, "utf-8");
    const lines = content.split("\n");

    let errorCount = 0;
    let warningCount = 0;
    let noteCount = 0;

    for (const line of lines) {
      if (LOG_PATTERNS.ERROR.test(line)) errorCount++;
      else if (LOG_PATTERNS.WARNING.test(line)) warningCount++;
      else if (LOG_PATTERNS.NOTE.test(line)) noteCount++;
    }

    if (errorCount > 0 || warningCount > 0 || severity_filter.includes("NOTE")) {
      results.push({
        file,
        errors: errorCount,
        warnings: warningCount,
        notes: noteCount,
        status: errorCount > 0 ? "FAILED" : warningCount > 0 ? "WARNING" : "CLEAN"
      });
    }
  }

  return {
    content: [{
      type: "text",
      text: JSON.stringify({
        directory,
        files_analyzed: files.length,
        files_with_issues: results.length,
        results
      }, null, 2),
    }],
  };
}

async function getLogSummary(args: { filepath: string }) {
  const { filepath } = args;

  if (!fs.existsSync(filepath)) {
    return { content: [{ type: "text", text: `Error: File not found: ${filepath}` }] };
  }

  const content = fs.readFileSync(filepath, "utf-8");
  const lines = content.split("\n");

  let errorCount = 0;
  let warningCount = 0;
  let noteCount = 0;
  let obsRead = 0;
  let obsCreated = 0;
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const line of lines) {
    if (LOG_PATTERNS.ERROR.test(line)) {
      errorCount++;
      errors.push(line.trim());
    } else if (LOG_PATTERNS.WARNING.test(line)) {
      warningCount++;
      warnings.push(line.trim());
    } else if (LOG_PATTERNS.NOTE.test(line)) {
      noteCount++;

      // Extract observation counts
      const obsMatch = line.match(LOG_PATTERNS.OBSERVATIONS);
      if (obsMatch) obsRead += parseInt(obsMatch[1]);

      const createdMatch = line.match(LOG_PATTERNS.CREATED);
      if (createdMatch) obsCreated += parseInt(createdMatch[1]);
    }
  }

  return {
    content: [{
      type: "text",
      text: JSON.stringify({
        filepath,
        summary: {
          errors: errorCount,
          warnings: warningCount,
          notes: noteCount,
          observations_read: obsRead,
          observations_created: obsCreated,
          status: errorCount > 0 ? "FAILED" : warningCount > 0 ? "WARNING" : "SUCCESS"
        },
        error_messages: errors.slice(0, 10),
        warning_messages: warnings.slice(0, 10)
      }, null, 2),
    }],
  };
}

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("SAS Log Analyzer MCP Server running on stdio");
}

main().catch(console.error);

