#!/usr/bin/env tsx
/**
 * Build Macro Index
 *
 * Parses the Global_macros_and_templates_list.xlsx and macro .sas files
 * to create a searchable index for the MCP server.
 *
 * Data sources:
 * 1. Excel file: Category, Subcategory, Macro Name, SME, Documentation path
 * 2. Macro headers: Keywords, Function description, Parameters with descriptions,
 *    Input datasets, Author, Revision history
 */

import ExcelJS from "exceljs";
import * as fs from "fs";
import * as path from "path";

interface MacroParameter {
  name: string;
  default: string;
  description: string;
  required: boolean;
}

interface MacroEntry {
  name: string;
  category: string;
  subcategory: string;
  description: string;
  keywords: string[];
  output_type: string;
  input_datasets: string[];
  parameters: MacroParameter[];
  filepath: string;
  sme: string;
  author: string;
  documentation: string;
  version_date: string;
  macros_called: string[];
}

// Configuration - update these paths for your environment
const EXCEL_PATH = "../../macros/Global_macros_and_templates_list.xlsx";
const MACROS_DIR = "../../macros";
const OUTPUT_PATH = "./macro-index.json";

/**
 * Parse macro header to extract metadata
 */
function parseMacroHeader(content: string): {
  keywords: string[];
  description: string;
  input_datasets: string[];
  author: string;
  version_date: string;
  macros_called: string[];
  parameters: MacroParameter[];
} {
  const result = {
    keywords: [] as string[],
    description: "",
    input_datasets: [] as string[],
    author: "",
    version_date: "",
    macros_called: [] as string[],
    parameters: [] as MacroParameter[]
  };

  // Extract Keywords section
  const keywordsMatch = content.match(/Keywords:\s*(.*?)(?=\n\s*\n|\n\s*Function:)/is);
  if (keywordsMatch) {
    result.keywords = keywordsMatch[1]
      .split(/[,\s]+/)
      .map(k => k.trim().toLowerCase())
      .filter(k => k.length > 2);
  }

  // Extract Function/Description
  const functionMatch = content.match(/Function:\s*([\s\S]*?)(?=\n\s*Author:|\n\s*Version)/i);
  if (functionMatch) {
    result.description = functionMatch[1]
      .replace(/\s+/g, " ")
      .trim();
  }

  // Extract Author
  const authorMatch = content.match(/Author:\s*(.*?)(?=\n)/i);
  if (authorMatch) {
    result.author = authorMatch[1].trim();
  }

  // Extract Version Date
  const versionMatch = content.match(/Version Date:\s*(.*?)(?=\n)/i);
  if (versionMatch) {
    result.version_date = versionMatch[1].trim();
  }

  // Extract Input Data / Input Datasets
  const inputMatch = content.match(/Input Data:\s*([\s\S]*?)(?=\n\s*Macros Called:|\n\s*Program Output:)/i);
  if (inputMatch) {
    const inputText = inputMatch[1].toLowerCase();
    // Extract dataset names like adsl, adae, adlb, etc.
    const datasetMatches = inputText.match(/(?:&\w+_from|lptda\.\w+|ad[a-z]{2,4})/gi);
    if (datasetMatches) {
      result.input_datasets = [...new Set(
        datasetMatches.map(d => d.replace(/.*\./, "").replace(/&|_from/g, "").toLowerCase())
      )];
    }
  }

  // Extract Macros Called
  const macrosMatch = content.match(/Macros Called:\s*([\s\S]*?)(?=\n\s*Program Output:|\n\s*Program log:)/i);
  if (macrosMatch) {
    const macrosText = macrosMatch[1];
    const macrosList = macrosText.match(/%?\w+0?\w*/g);
    if (macrosList) {
      result.macros_called = macrosList
        .map(m => m.replace(/%/g, "").trim())
        .filter(m => m.length > 2 && !m.match(/^(the|and|for|with)$/i));
    }
  }

  // Extract Parameters from header documentation (Macro Parameters section)
  const paramSection = content.match(/Macro Parameters:[\s\S]*?(?=Program Flow:|Limitations:|Comments:|Revisions:|\*{5,}|-{5,})/i);
  if (paramSection) {
    result.parameters = parseParameterDescriptions(paramSection[0], content);
  } else {
    // Fall back to parsing macro signature
    result.parameters = parseParametersFromSignature(content);
  }

  return result;
}

/**
 * Parse parameter descriptions from Macro Parameters section
 */
function parseParameterDescriptions(paramSection: string, fullContent: string): MacroParameter[] {
  const params: MacroParameter[] = [];

  // First get parameter names and defaults from macro signature
  const signatureParams = parseParametersFromSignature(fullContent);
  const signatureMap = new Map(signatureParams.map(p => [p.name.toLowerCase(), p]));

  // Parse descriptions from header
  // Pattern: parameter_name = description OR parameter_name - description
  const lines = paramSection.split("\n");
  let currentParam = "";
  let currentDesc = "";

  for (const line of lines) {
    // Match parameter name at start of line (possibly with = or -)
    const paramMatch = line.match(/^\s*(\w+)\s*[=\-:]\s*(.*)$/);
    if (paramMatch) {
      // Save previous parameter
      if (currentParam && signatureMap.has(currentParam.toLowerCase())) {
        const sigParam = signatureMap.get(currentParam.toLowerCase())!;
        params.push({
          ...sigParam,
          description: currentDesc.trim()
        });
        signatureMap.delete(currentParam.toLowerCase());
      }
      currentParam = paramMatch[1];
      currentDesc = paramMatch[2];
    } else if (currentParam && line.trim()) {
      // Continuation of description
      currentDesc += " " + line.trim();
    }
  }

  // Don't forget last parameter
  if (currentParam && signatureMap.has(currentParam.toLowerCase())) {
    const sigParam = signatureMap.get(currentParam.toLowerCase())!;
    params.push({
      ...sigParam,
      description: currentDesc.trim()
    });
    signatureMap.delete(currentParam.toLowerCase());
  }

  // Add remaining parameters from signature that weren't documented
  for (const param of signatureMap.values()) {
    params.push(param);
  }

  return params;
}

/**
 * Parse parameters from macro signature: %macro name(param1=default, param2=, ...);
 */
function parseParametersFromSignature(content: string): MacroParameter[] {
  const params: MacroParameter[] = [];

  // Match macro definition including multi-line parameters
  const macroMatch = content.match(/%macro\s+\w+\s*\(([\s\S]*?)\)\s*;/i);
  if (!macroMatch) return params;

  const paramBlock = macroMatch[1];

  // Split by comma or newline, handling multi-line definitions
  const paramLines = paramBlock.split(/[\n,]/).map(l => l.trim()).filter(l => l);

  for (const line of paramLines) {
    // Match: param_name = default_value or param_name= (empty)
    const paramMatch = line.match(/^\s*(\w+)\s*=\s*(.*?)(?:\/\*.*\*\/)?$/);
    if (paramMatch) {
      const name = paramMatch[1].trim();
      const defaultValue = paramMatch[2].trim();

      params.push({
        name,
        default: defaultValue,
        description: "",
        required: defaultValue === "" || defaultValue.toLowerCase().includes("required")
      });
    }
  }

  return params;
}


/**
 * Infer output type from macro name and category
 */
function inferOutputType(name: string, category: string): string {
  const nameLower = name.toLowerCase();
  const catLower = category.toLowerCase();

  if (nameLower.includes("listing") || nameLower.includes("list")) return "listing";
  if (nameLower.includes("plot") || nameLower.includes("graph") || catLower.includes("graphic")) return "figure";
  if (catLower.includes("adam") || catLower.includes("sdtm") || catLower.includes("data")) return "dataset";
  if (catLower.includes("utility") || catLower.includes("tool")) return "utility";
  return "table";
}

/**
 * Extract additional keywords from description and name
 */
function extractKeywords(description: string, name: string, existingKeywords: string[]): string[] {
  const keywords = new Set(existingKeywords);
  const text = (description + " " + name).toLowerCase();

  // Domain keywords
  const domainTerms: Record<string, string[]> = {
    "ae": ["adverse", "events", "safety", "teae", "treatment-emergent"],
    "demographics": ["age", "gender", "sex", "race", "ethnicity", "baseline"],
    "disposition": ["discontinuation", "completion", "withdrawal", "ds"],
    "laboratory": ["lab", "adlb", "hematology", "chemistry", "shift"],
    "vital signs": ["vital", "blood pressure", "heart rate", "temperature", "advs"],
    "efficacy": ["efficacy", "response", "endpoint", "primary", "secondary"],
    "concomitant": ["conmed", "cm", "medication", "adcm"],
    "medical history": ["mh", "history", "admh"],
    "exposure": ["exposure", "dose", "dosing", "adex"],
    "survival": ["kaplan", "meier", "survival", "tte", "time-to-event", "adtte"],
    "protocol deviation": ["pd", "deviation", "protocol", "addv"]
  };

  for (const [key, terms] of Object.entries(domainTerms)) {
    if (terms.some(term => text.includes(term))) {
      keywords.add(key);
      terms.filter(t => text.includes(t)).forEach(t => keywords.add(t));
    }
  }

  return [...keywords].filter(k => k.length > 2);
}

/**
 * Infer input datasets from description and parameters
 */
function inferInputDatasets(description: string, name: string, params: MacroParameter[]): string[] {
  const datasets = new Set<string>();
  const text = (description + " " + name).toLowerCase();

  // Check parameter defaults for dataset references
  for (const param of params) {
    const defaultLower = param.default.toLowerCase();
    if (defaultLower.includes("lptda.") || defaultLower.includes("ad")) {
      const match = defaultLower.match(/(?:lptda\.)?ad[a-z]{2,6}/);
      if (match) {
        datasets.add(match[0].replace("lptda.", ""));
      }
    }
  }

  // Infer from description
  const datasetMap: Record<string, string[]> = {
    "adsl": ["population", "subject", "participant", "demographic"],
    "adae": ["adverse", "ae", "safety event"],
    "adlb": ["lab", "laboratory", "hematology", "chemistry"],
    "advs": ["vital", "blood pressure", "temperature"],
    "adcm": ["concomitant", "medication", "conmed"],
    "admh": ["medical history", "mh"],
    "adtte": ["survival", "time-to-event", "kaplan"],
    "adex": ["exposure", "dose", "dosing"],
    "addv": ["deviation", "protocol deviation"]
  };

  for (const [ds, terms] of Object.entries(datasetMap)) {
    if (terms.some(term => text.includes(term))) {
      datasets.add(ds);
    }
  }

  return datasets.size > 0 ? [...datasets] : ["adsl"];
}

/**
 * Main function to build the macro index
 */
async function buildIndex() {
  console.log("Building macro index...\n");

  const macros: MacroEntry[] = [];
  const macrosDir = path.resolve(__dirname, MACROS_DIR);

  // Strategy 1: Try to read Excel file for category/SME info
  let excelData = new Map<string, { category: string; subcategory: string; sme: string; documentation: string }>();

  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(path.resolve(__dirname, EXCEL_PATH));

    // Try common sheet names
    const sheet = workbook.getWorksheet("Macros") || workbook.getWorksheet("Sheet1") || workbook.worksheets[0];

    if (sheet) {
      console.log(`Reading Excel sheet: ${sheet.name}`);

      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // Skip header

        // Adjust column indices based on your actual Excel structure
        // Common structure: Category, Subcategory, Type, Macro Name, Description, ..., SME, Documentation
        const macroName = String(row.getCell(4).value || "")
          .replace(/%/g, "")
          .replace(/\.sas$/i, "")
          .trim()
          .toLowerCase();

        if (macroName) {
          excelData.set(macroName, {
            category: String(row.getCell(2).value || ""),
            subcategory: String(row.getCell(3).value || ""),
            sme: String(row.getCell(8).value || ""),
            documentation: String(row.getCell(7).value || "")
          });
        }
      });

      console.log(`Found ${excelData.size} macros in Excel\n`);
    }
  } catch (err) {
    console.log(`Note: Could not read Excel file (may be open): ${err instanceof Error ? err.message : err}`);
    console.log("Proceeding with macro file parsing only...\n");
  }

  // Strategy 2: Scan .sas files in macros directory
  const sasFiles = fs.readdirSync(macrosDir)
    .filter(f => f.endsWith(".sas"))
    .filter(f => !f.startsWith("startup")); // Exclude startup files

  console.log(`Found ${sasFiles.length} .sas files to process\n`);

  let processed = 0;
  let withParams = 0;

  for (const sasFile of sasFiles) {
    const macroName = sasFile.replace(/\.sas$/i, "").toLowerCase();
    const filepath = path.join(macrosDir, sasFile);

    try {
      const content = fs.readFileSync(filepath, "utf-8");

      // Parse macro header
      const headerData = parseMacroHeader(content);

      // Get Excel data if available
      const excel = excelData.get(macroName) || {
        category: inferCategoryFromName(macroName),
        subcategory: "",
        sme: "",
        documentation: ""
      };

      // Build entry
      const entry: MacroEntry = {
        name: macroName,
        category: excel.category,
        subcategory: excel.subcategory,
        description: headerData.description || `Macro ${macroName}`,
        keywords: extractKeywords(headerData.description, macroName, headerData.keywords),
        output_type: inferOutputType(macroName, excel.category),
        input_datasets: inferInputDatasets(headerData.description, macroName, headerData.parameters),
        parameters: headerData.parameters,
        filepath: `macros/${sasFile}`,
        sme: excel.sme || headerData.author,
        author: headerData.author,
        documentation: excel.documentation,
        version_date: headerData.version_date,
        macros_called: headerData.macros_called
      };

      macros.push(entry);
      processed++;
      if (entry.parameters.length > 0) withParams++;

      // Progress indicator
      if (processed % 50 === 0) {
        console.log(`Processed ${processed}/${sasFiles.length} macros...`);
      }
    } catch (err) {
      console.error(`Error processing ${sasFile}: ${err instanceof Error ? err.message : err}`);
    }
  }

  // Sort by name
  macros.sort((a, b) => a.name.localeCompare(b.name));

  // Write output
  const outputPath = path.resolve(__dirname, OUTPUT_PATH);
  fs.writeFileSync(outputPath, JSON.stringify(macros, null, 2));

  console.log(`\n${"=".repeat(60)}`);
  console.log(`Index built successfully!`);
  console.log(`${"=".repeat(60)}`);
  console.log(`Total macros indexed: ${macros.length}`);
  console.log(`Macros with parameters: ${withParams}`);
  console.log(`Output file: ${outputPath}`);

  // Summary by category
  const categories = new Map<string, number>();
  for (const m of macros) {
    categories.set(m.category || "Uncategorized", (categories.get(m.category || "Uncategorized") || 0) + 1);
  }
  console.log(`\nBy Category:`);
  for (const [cat, count] of [...categories.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${cat}: ${count}`);
  }
}

/**
 * Infer category from macro name prefix
 */
function inferCategoryFromName(name: string): string {
  if (name.startsWith("asr0")) return "Standard Report";
  if (name.startsWith("gr0")) return "Standard Report";
  if (name.startsWith("eff0") || name.startsWith("ef0")) return "Statistical";
  if (name.startsWith("tte0")) return "Statistical";
  if (name.includes("plot") || name.includes("graph")) return "Graphics";
  if (name.startsWith("read0") || name.startsWith("check0")) return "Utility";
  if (name.includes("adam") || name.includes("sdtm")) return "ADaM/SDTM";
  return "Utility";
}

// Run
buildIndex().catch(console.error);

