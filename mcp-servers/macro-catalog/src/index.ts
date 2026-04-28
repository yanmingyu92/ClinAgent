#!/usr/bin/env node
/**
 * Macro Catalog MCP Server
 *
 * Provides intelligent macro search and call generation capabilities.
 * Enables Cline to find the right macro based on output descriptions.
 *
 * ARCHITECTURE (Skill Pattern):
 * - Level 1 (SKILL.md): Overview, quick reference, triggers
 * - Level 2 (search.json): Light search index for discovery
 * - Level 3 (reference/*.md): Detailed parameter documentation
 * - Level 4 (templates/*.sas): Full commented templates
 *
 * Tiered Loading:
 * 1. Load search.json for quick discovery (always loaded)
 * 2. Load macro-index.json for full details (on-demand)
 * 3. Read template files for complete examples (on-demand)
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import Fuse from "fuse.js";
import * as fs from "fs";
import * as path from "path";

// Types for tiered loading
interface MacroSearchEntry {
  name: string;
  category: string;
  subcategory?: string;
  description: string;
  keywords: string[];
  output_type: string;
  input_datasets: string[];
}

interface MacroParameter {
  name: string;
  default: string;
  description: string;
  required: boolean;
}

interface MacroDetailEntry extends MacroSearchEntry {
  parameters: MacroParameter[];
  filepath: string;
  sme: string;
  author?: string;
  documentation: string;
  version_date?: string;
  macros_called?: string[];
}

// Skill paths (relative to workspace)
const SKILL_BASE = "skills/macro-catalog";
const SEARCH_INDEX_PATH = `${SKILL_BASE}/search.json`;
const TEMPLATE_DIR = `${SKILL_BASE}/templates/macro-calls`;
const REFERENCE_DIR = `${SKILL_BASE}/reference`;

// Tiered indexes
let searchIndex: MacroSearchEntry[] = [];
let detailIndex: Map<string, MacroDetailEntry> = new Map();
let fuseSearch: Fuse<MacroSearchEntry>;

/**
 * Load Level 2 search index (light, always loaded)
 */
function loadSearchIndex() {
  const searchPath = path.join(process.cwd(), SEARCH_INDEX_PATH);

  if (fs.existsSync(searchPath)) {
    const data = JSON.parse(fs.readFileSync(searchPath, "utf-8"));
    searchIndex = data.macros || [];
  } else {
    // Fallback to built-in index
    searchIndex = getBuiltInSearchIndex();
  }

  // Initialize Fuse.js for fuzzy search
  fuseSearch = new Fuse(searchIndex, {
    keys: [
      { name: "name", weight: 0.3 },
      { name: "description", weight: 0.4 },
      { name: "keywords", weight: 0.2 },
      { name: "category", weight: 0.1 },
    ],
    threshold: 0.4,
    includeScore: true,
  });
}

/**
 * Load Level 3+ detail for a specific macro (on-demand)
 */
function loadMacroDetail(macroName: string): MacroDetailEntry | null {
  // Check cache first
  if (detailIndex.has(macroName.toLowerCase())) {
    return detailIndex.get(macroName.toLowerCase())!;
  }

  // Try to load from macro-index.json (full index)
  const indexPath = path.join(process.cwd(), "macro-index.json");
  if (fs.existsSync(indexPath)) {
    const fullIndex = JSON.parse(fs.readFileSync(indexPath, "utf-8")) as MacroDetailEntry[];
    const macro = fullIndex.find(m => m.name.toLowerCase() === macroName.toLowerCase());
    if (macro) {
      detailIndex.set(macroName.toLowerCase(), macro);
      return macro;
    }
  }

  // Fallback to built-in details
  const builtIn = getBuiltInMacroDetails(macroName);
  if (builtIn) {
    detailIndex.set(macroName.toLowerCase(), builtIn);
    return builtIn;
  }

  return null;
}

/**
 * Load template file for a macro (Level 4)
 */
function loadMacroTemplate(macroName: string): string | null {
  const templatePath = path.join(process.cwd(), TEMPLATE_DIR, `${macroName.toLowerCase()}.sas`);
  if (fs.existsSync(templatePath)) {
    return fs.readFileSync(templatePath, "utf-8");
  }
  return null;
}

/**
 * Built-in search index (Level 2) - light data for discovery
 */
function getBuiltInSearchIndex(): MacroSearchEntry[] {
  return [
    {
      name: "asr0ae0summary",
      category: "Standard Report",
      subcategory: "ASR Macro",
      description: "Creates AE Summary table with counts and percentages of adverse events",
      keywords: ["adverse events", "AE", "summary", "safety", "counts", "percentages", "TEAE"],
      output_type: "table",
      input_datasets: ["adsl", "adae"]
    },
    {
      name: "asr0age0gender",
      category: "Standard Report",
      subcategory: "ASR Macro",
      description: "Creates demographics table with age categories and sex distribution",
      keywords: ["demographics", "age", "gender", "sex", "baseline", "characteristics"],
      output_type: "table",
      input_datasets: ["adsl"]
    },
    {
      name: "asr0baseline0characteristics",
      category: "Standard Report",
      subcategory: "ASR Macro",
      description: "Creates baseline characteristics summary table",
      keywords: ["baseline", "characteristics", "demographics", "summary"],
      output_type: "table",
      input_datasets: ["adsl"]
    },
    {
      name: "asr0ds",
      category: "Standard Report",
      subcategory: "ASR Macro",
      description: "Creates disposition table with counts and percentages",
      keywords: ["disposition", "discontinuation", "completion", "study status", "screening"],
      output_type: "table",
      input_datasets: ["adsl"]
    },
    {
      name: "asr0cm",
      category: "Standard Report",
      subcategory: "ASR Macro",
      description: "Creates concomitant medications summary table",
      keywords: ["concomitant", "medications", "CM", "drugs", "prior", "conmed"],
      output_type: "table",
      input_datasets: ["adsl", "adcm"]
    },
    {
      name: "asr0extent0of0exposure",
      category: "Standard Report",
      subcategory: "ASR Macro",
      description: "Creates extent of drug exposure table",
      keywords: ["exposure", "duration", "dose", "treatment", "extent"],
      output_type: "table",
      input_datasets: ["adsl", "adex"]
    },
    {
      name: "kmplot",
      category: "Graphics",
      subcategory: "GR Macro",
      description: "Creates Kaplan-Meier survival plot with risk table",
      keywords: ["kaplan-meier", "survival", "time-to-event", "KM", "plot", "figure", "TTE"],
      output_type: "figure",
      input_datasets: ["adtte"]
    },
  ];
}

/**
 * Built-in macro details (Level 3) - on-demand loading
 */
function getBuiltInMacroDetails(macroName: string): MacroDetailEntry | null {
  const details: Record<string, MacroDetailEntry> = {
    "asr0ae0summary": {
      name: "asr0ae0summary",
      category: "Standard Report",
      subcategory: "ASR Macro",
      description: "Creates AE Summary table with counts and percentages of adverse events",
      keywords: ["adverse events", "AE", "summary", "safety", "counts", "percentages"],
      output_type: "table",
      input_datasets: ["adsl", "adae"],
      parameters: [
        { name: "population_from", default: "lptda.adsl", description: "Population dataset", required: false },
        { name: "population_where", default: "", description: "WHERE clause for population filter", required: false },
        { name: "observation_from", default: "lptda.adae", description: "AE observation dataset", required: false },
        { name: "observation_where", default: "", description: "WHERE clause for observation filter", required: false },
        { name: "therapy_des_var", default: "trt01a", description: "Treatment description variable", required: false },
        { name: "therapy_cd_var", default: "", description: "Treatment code variable (numeric)", required: false },
        { name: "study_type", default: "drug", description: "Study type: drug or vaccine", required: false },
        { name: "display_totals", default: "N", description: "Display total column (Y/N)", required: false },
        { name: "display_tox_grade_rows", default: "N", description: "Display toxicity grade rows (Y/N)", required: false },
        { name: "rename_output", default: "asr0ae0summary", description: "Output filename without extension", required: false },
        { name: "output_fileref", default: "fptotb", description: "Output file reference", required: false },
        { name: "page_orientation", default: "l", description: "Page orientation (l/p)", required: false },
        { name: "debug", default: "analysis", description: "Debug mode (Y/N/analysis)", required: false },
      ],
      filepath: "macros/asr0ae0summary.sas",
      sme: "Dan Feng Fu",
      documentation: "\\\\file-server\\standards\\usermanuals\\asr0ae0summary"
    },
    "asr0age0gender": {
      name: "asr0age0gender",
      category: "Standard Report",
      subcategory: "ASR Macro",
      description: "Creates demographics table with age categories and sex distribution",
      keywords: ["demographics", "age", "gender", "sex", "baseline"],
      output_type: "table",
      input_datasets: ["adsl"],
      parameters: [
        { name: "population_from", default: "lptda.adsl", description: "Population dataset", required: false },
        { name: "population_where", default: "", description: "WHERE clause", required: false },
        { name: "therapy_des_var", default: "trt01p", description: "Treatment description variable", required: false },
        { name: "category_frame", default: "lptmt.asr0fram", description: "Category frame dataset", required: true },
        { name: "display_totals", default: "N", description: "Display total column", required: false },
        { name: "display_mean", default: "Y", description: "Display mean age", required: false },
        { name: "display_median", default: "Y", description: "Display median age", required: false },
        { name: "rename_output", default: "asr0age0gender", description: "Output filename", required: false },
      ],
      filepath: "macros/asr0age0gender.sas",
      sme: "Preetham Palukuru",
      documentation: "\\\\file-server\\standards\\usermanuals\\asr0age0gender"
    },
    "asr0ds": {
      name: "asr0ds",
      category: "Standard Report",
      subcategory: "ASR Macro",
      description: "Creates disposition table with counts and percentages",
      keywords: ["disposition", "discontinuation", "completion"],
      output_type: "table",
      input_datasets: ["adsl"],
      parameters: [
        { name: "population_from", default: "lptda.adsl", description: "Population dataset", required: false },
        { name: "population_where", default: "", description: "WHERE clause", required: false },
        { name: "therapy_des_var", default: "trt01p", description: "Treatment variable", required: false },
        { name: "display_totals", default: "N", description: "Display total column", required: false },
        { name: "rename_output", default: "asr0ds", description: "Output filename", required: false },
      ],
      filepath: "macros/asr0ds.sas",
      sme: "",
      documentation: ""
    },
  };

  return details[macroName.toLowerCase()] || null;
}

// Create server
const server = new Server(
  { name: "macro-catalog", version: "2.0.0" },
  { capabilities: { tools: {} } }
);

// Load search index on startup (Level 2 - always loaded)
loadSearchIndex();

// Define tools with tiered loading approach
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "search_macros",
      description: "Search for macros by description, output type, or keywords. Uses Level 2 light index for fast discovery.",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Natural language description (e.g., 'AE summary table')" },
          category: { type: "string", description: "Filter by category: Standard Report, Statistical, ADaM, Utility, Graphics" },
          output_type: { type: "string", description: "Filter by output: table, listing, figure, dataset" },
          limit: { type: "number", description: "Max results (default: 5)", default: 5 }
        },
        required: ["query"]
      }
    },
    {
      name: "get_macro_details",
      description: "Get full documentation and parameters for a specific macro. Loads Level 3 detailed data on-demand.",
      inputSchema: {
        type: "object",
        properties: {
          macro_name: { type: "string", description: "Macro name without % (e.g., 'asr0ae0summary')" },
          include_template: { type: "boolean", description: "Include the full commented template (Level 4)", default: false }
        },
        required: ["macro_name"]
      }
    },
    {
      name: "generate_macro_call",
      description: "Generate a SAS macro call statement with specified parameters",
      inputSchema: {
        type: "object",
        properties: {
          macro_name: { type: "string", description: "Macro name" },
          parameters: { type: "object", description: "Parameter name-value pairs" },
          output_name: { type: "string", description: "Desired output filename" },
          include_header: { type: "boolean", description: "Include program header comments", default: true }
        },
        required: ["macro_name"]
      }
    },
    {
      name: "list_macros_by_category",
      description: "List all macros in a category",
      inputSchema: {
        type: "object",
        properties: {
          category: { type: "string", description: "Category name" }
        },
        required: ["category"]
      }
    },
    {
      name: "get_macro_template",
      description: "Get the full commented template file for a macro (Level 4 data)",
      inputSchema: {
        type: "object",
        properties: {
          macro_name: { type: "string", description: "Macro name" }
        },
        required: ["macro_name"]
      }
    }
  ]
}));

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    case "search_macros":
      return searchMacros(args as { query: string; category?: string; output_type?: string; limit?: number });
    case "get_macro_details":
      return getMacroDetails(args as { macro_name: string; include_template?: boolean });
    case "generate_macro_call":
      return generateMacroCall(args as { macro_name: string; parameters?: Record<string, string>; output_name?: string; include_header?: boolean });
    case "list_macros_by_category":
      return listMacrosByCategory(args as { category: string });
    case "get_macro_template":
      return getMacroTemplate(args as { macro_name: string });
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
});

// Tool implementations

/**
 * Search macros using Level 2 light index
 */
function searchMacros(args: { query: string; category?: string; output_type?: string; limit?: number }) {
  const { query, category, output_type, limit = 5 } = args;

  let results = fuseSearch.search(query);

  // Apply filters
  if (category) {
    results = results.filter(r => r.item.category.toLowerCase().includes(category.toLowerCase()));
  }
  if (output_type) {
    results = results.filter(r => r.item.output_type === output_type);
  }

  const matches = results.slice(0, limit).map(r => ({
    macro_name: r.item.name,
    category: r.item.category,
    description: r.item.description,
    output_type: r.item.output_type,
    confidence: Math.round((1 - (r.score || 0)) * 100),
    input_datasets: r.item.input_datasets,
    // Helpful hints for next steps
    next_step: `Use get_macro_details('${r.item.name}') for full parameter documentation`
  }));

  return {
    content: [{
      type: "text",
      text: JSON.stringify({
        query,
        matches_found: matches.length,
        matches,
        hint: "Use get_macro_details() to load full parameter info for selected macro"
      }, null, 2)
    }]
  };
}

/**
 * Get macro details - loads Level 3 data on-demand
 */
function getMacroDetails(args: { macro_name: string; include_template?: boolean }) {
  // Load detail on-demand (Level 3)
  const macro = loadMacroDetail(args.macro_name);

  if (!macro) {
    return {
      content: [{ type: "text", text: `Macro '${args.macro_name}' not found in catalog` }]
    };
  }

  const result: Record<string, unknown> = {
    name: macro.name,
    category: macro.category,
    description: macro.description,
    input_datasets: macro.input_datasets,
    output_type: macro.output_type,
    parameters: macro.parameters,
    filepath: macro.filepath,
    sme: macro.sme,
    documentation: macro.documentation,
    example_call: generateExampleCall(macro)
  };

  // Optionally include template (Level 4)
  if (args.include_template) {
    const template = loadMacroTemplate(args.macro_name);
    if (template) {
      result.template = template;
    }
  }

  return {
    content: [{
      type: "text",
      text: JSON.stringify(result, null, 2)
    }]
  };
}

/**
 * Get full macro template (Level 4)
 */
function getMacroTemplate(args: { macro_name: string }) {
  const template = loadMacroTemplate(args.macro_name);

  if (!template) {
    return {
      content: [{
        type: "text",
        text: `Template for '${args.macro_name}' not found. Check skills/macro-catalog/templates/macro-calls/`
      }]
    };
  }

  return {
    content: [{
      type: "text",
      text: template
    }]
  };
}

/**
 * Generate a macro call with specified parameters
 */
function generateMacroCall(args: { macro_name: string; parameters?: Record<string, string>; output_name?: string; include_header?: boolean }) {
  const macro = loadMacroDetail(args.macro_name);

  if (!macro) {
    return {
      content: [{ type: "text", text: `Macro '${args.macro_name}' not found` }]
    };
  }

  const params = args.parameters || {};
  if (args.output_name) {
    params.rename_output = args.output_name;
  }

  // Build parameter string
  const paramLines = macro.parameters.map(p => {
    const value = params[p.name] !== undefined ? params[p.name] : p.default;
    return `  ${p.name} = ${value}`;
  });

  let macroCall = "";

  if (args.include_header !== false) {
    macroCall = `/******************************************************************************
* Macro Call: %${macro.name}
* Output:     ${params.rename_output || macro.name}.rtf
******************************************************************************/

`;
  }

  macroCall += `%${macro.name}(\n${paramLines.join("\n ,")}\n);`;

  return {
    content: [{
      type: "text",
      text: JSON.stringify({
        macro_name: macro.name,
        generated_call: macroCall,
        parameters_used: params
      }, null, 2)
    }]
  };
}

/**
 * List macros by category using Level 2 search index
 */
function listMacrosByCategory(args: { category: string }) {
  const matches = searchIndex.filter(m =>
    m.category.toLowerCase().includes(args.category.toLowerCase())
  );

  return {
    content: [{
      type: "text",
      text: JSON.stringify({
        category: args.category,
        count: matches.length,
        macros: matches.map(m => ({
          name: m.name,
          subcategory: m.subcategory,
          description: m.description.substring(0, 100) + (m.description.length > 100 ? "..." : ""),
          output_type: m.output_type
        }))
      }, null, 2)
    }]
  };
}

/**
 * Generate example call from macro details
 */
function generateExampleCall(macro: MacroDetailEntry): string {
  const paramLines = macro.parameters.slice(0, 5).map(p =>
    `  ${p.name} = ${p.default || '<required>'}`
  );
  return `%${macro.name}(\n${paramLines.join("\n ,")}\n);`;
}

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Macro Catalog MCP Server running on stdio");
}

main().catch(console.error);

