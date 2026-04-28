#!/usr/bin/env node
/**
 * SAS Dataset Reader MCP Server
 * 
 * Provides tools for reading SAS7BDAT files and extracting metadata.
 * This enables Cline to understand and validate SAS datasets.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { spawn } from "child_process";
import * as fs from "fs";
import * as path from "path";

// Create server instance
const server = new Server(
  {
    name: "sas-dataset-reader",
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
        name: "read_sas_dataset",
        description: "Read a SAS dataset (.sas7bdat) and return rows as JSON. Use this to inspect data values.",
        inputSchema: {
          type: "object",
          properties: {
            filepath: {
              type: "string",
              description: "Full path to the .sas7bdat file",
            },
            limit: {
              type: "number",
              description: "Maximum number of rows to return (default: 100)",
              default: 100,
            },
            columns: {
              type: "array",
              items: { type: "string" },
              description: "Specific columns to return (optional, returns all if not specified)",
            },
          },
          required: ["filepath"],
        },
      },
      {
        name: "get_sas_metadata",
        description: "Get variable names, types, labels, and formats from a SAS dataset. Use this to understand dataset structure.",
        inputSchema: {
          type: "object",
          properties: {
            filepath: {
              type: "string",
              description: "Full path to the .sas7bdat file",
            },
          },
          required: ["filepath"],
        },
      },
      {
        name: "compare_sas_datasets",
        description: "Compare two SAS datasets and return differences. Useful for QC validation.",
        inputSchema: {
          type: "object",
          properties: {
            base_path: {
              type: "string",
              description: "Path to the base/production dataset",
            },
            compare_path: {
              type: "string",
              description: "Path to the comparison/QC dataset",
            },
            key_vars: {
              type: "array",
              items: { type: "string" },
              description: "Key variables for matching records",
            },
          },
          required: ["base_path", "compare_path"],
        },
      },
    ],
  };
});

// Handle tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    case "read_sas_dataset":
      return await readSasDataset(args as { filepath: string; limit?: number; columns?: string[] });
    
    case "get_sas_metadata":
      return await getSasMetadata(args as { filepath: string });
    
    case "compare_sas_datasets":
      return await compareSasDatasets(args as { base_path: string; compare_path: string; key_vars?: string[] });
    
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
});

/**
 * Read SAS dataset using Python pandas (most reliable method)
 */
async function readSasDataset(args: { filepath: string; limit?: number; columns?: string[] }): Promise<{ content: Array<{ type: string; text: string }> }> {
  const { filepath, limit = 100, columns } = args;
  
  if (!fs.existsSync(filepath)) {
    return {
      content: [{ type: "text", text: `Error: File not found: ${filepath}` }],
    };
  }

  const pythonScript = `
import pandas as pd
import json
import sys

try:
    df = pd.read_sas('${filepath.replace(/\\/g, "\\\\")}')
    ${columns ? `df = df[${JSON.stringify(columns)}]` : ""}
    df = df.head(${limit})
    # Convert to JSON-serializable format
    result = df.to_dict(orient='records')
    print(json.dumps(result, default=str))
except Exception as e:
    print(json.dumps({"error": str(e)}))
`;

  try {
    const result = await runPython(pythonScript);
    const data = JSON.parse(result);
    
    if (data.error) {
      return { content: [{ type: "text", text: `Error reading dataset: ${data.error}` }] };
    }
    
    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    };
  } catch (error) {
    return {
      content: [{ type: "text", text: `Error: ${error}` }],
    };
  }
}

/**
 * Get metadata from SAS dataset
 */
async function getSasMetadata(args: { filepath: string }): Promise<{ content: Array<{ type: string; text: string }> }> {
  const { filepath } = args;

  if (!fs.existsSync(filepath)) {
    return {
      content: [{ type: "text", text: `Error: File not found: ${filepath}` }],
    };
  }

  const pythonScript = `
import pandas as pd
import json
import sys

try:
    df = pd.read_sas('${filepath.replace(/\\/g, "\\\\")}')

    metadata = {
        'nobs': len(df),
        'nvars': len(df.columns),
        'variables': []
    }

    for col in df.columns:
        var_info = {
            'name': col,
            'type': str(df[col].dtype),
            'non_null_count': int(df[col].count()),
            'null_count': int(df[col].isnull().sum())
        }

        # Add sample values for character variables
        if df[col].dtype == 'object':
            var_info['sample_values'] = df[col].dropna().unique()[:5].tolist()
        else:
            var_info['min'] = float(df[col].min()) if not df[col].isnull().all() else None
            var_info['max'] = float(df[col].max()) if not df[col].isnull().all() else None
            var_info['mean'] = float(df[col].mean()) if not df[col].isnull().all() else None

        metadata['variables'].append(var_info)

    print(json.dumps(metadata, default=str))
except Exception as e:
    print(json.dumps({"error": str(e)}))
`;

  try {
    const result = await runPython(pythonScript);
    const data = JSON.parse(result);

    if (data.error) {
      return { content: [{ type: "text", text: `Error reading metadata: ${data.error}` }] };
    }

    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    };
  } catch (error) {
    return {
      content: [{ type: "text", text: `Error: ${error}` }],
    };
  }
}

/**
 * Compare two SAS datasets
 */
async function compareSasDatasets(args: { base_path: string; compare_path: string; key_vars?: string[] }): Promise<{ content: Array<{ type: string; text: string }> }> {
  const { base_path, compare_path, key_vars = [] } = args;

  if (!fs.existsSync(base_path)) {
    return {
      content: [{ type: "text", text: `Error: Base file not found: ${base_path}` }],
    };
  }

  if (!fs.existsSync(compare_path)) {
    return {
      content: [{ type: "text", text: `Error: Compare file not found: ${compare_path}` }],
    };
  }

  const pythonScript = `
import pandas as pd
import json
import sys

try:
    base_df = pd.read_sas('${base_path.replace(/\\/g, "\\\\")}')
    comp_df = pd.read_sas('${compare_path.replace(/\\/g, "\\\\")}')

    comparison = {
        'base_nobs': len(base_df),
        'compare_nobs': len(comp_df),
        'base_nvars': len(base_df.columns),
        'compare_nvars': len(comp_df.columns),
        'differences': []
    }

    # Compare column names
    base_cols = set(base_df.columns)
    comp_cols = set(comp_df.columns)

    missing_in_compare = list(base_cols - comp_cols)
    missing_in_base = list(comp_cols - base_cols)

    if missing_in_compare:
        comparison['differences'].append({
            'type': 'missing_variables',
            'location': 'compare',
            'variables': missing_in_compare
        })

    if missing_in_base:
        comparison['differences'].append({
            'type': 'extra_variables',
            'location': 'compare',
            'variables': missing_in_base
        })

    # Compare data if key variables provided
    key_vars = ${JSON.stringify(key_vars)}
    if key_vars and all(k in base_cols and k in comp_cols for k in key_vars):
        # Merge on key variables
        merged = base_df.merge(comp_df, on=key_vars, how='outer', suffixes=('_base', '_comp'), indicator=True)

        only_in_base = len(merged[merged['_merge'] == 'left_only'])
        only_in_comp = len(merged[merged['_merge'] == 'right_only'])
        in_both = len(merged[merged['_merge'] == 'both'])

        comparison['match_summary'] = {
            'only_in_base': only_in_base,
            'only_in_compare': only_in_comp,
            'in_both': in_both,
            'match_rate': round(in_both / len(merged) * 100, 2) if len(merged) > 0 else 0
        }

    comparison['summary'] = 'Datasets are identical' if not comparison['differences'] else f"{len(comparison['differences'])} difference(s) found"

    print(json.dumps(comparison, default=str))
except Exception as e:
    print(json.dumps({"error": str(e)}))
`;

  try {
    const result = await runPython(pythonScript);
    const data = JSON.parse(result);

    if (data.error) {
      return { content: [{ type: "text", text: `Error comparing datasets: ${data.error}` }] };
    }

    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    };
  } catch (error) {
    return {
      content: [{ type: "text", text: `Error: ${error}` }],
    };
  }
}

/**
 * Helper function to run Python scripts
 */
function runPython(script: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const python = spawn("python", ["-c", script]);
    let stdout = "";
    let stderr = "";
    
    python.stdout.on("data", (data) => { stdout += data.toString(); });
    python.stderr.on("data", (data) => { stderr += data.toString(); });
    
    python.on("close", (code) => {
      if (code === 0) {
        resolve(stdout.trim());
      } else {
        reject(new Error(stderr || `Python exited with code ${code}`));
      }
    });
  });
}

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("SAS Dataset Reader MCP Server running on stdio");
}

main().catch(console.error);

