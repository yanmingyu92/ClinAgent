/*
 * Study: Pilot01 (CDISC eSubmission-Benchmark)
 * Defect ID: SEED03
 * Expected log signature: >= 1 ERROR (undeclared libref), no output dataset
 * Input: ADSL.xpt (SHA-256: d32e7fd617cd74ad1d3071a2f8d8c41fa68cf0636fe924addb4464ae6da5b8ca)
 * Purpose: ERROR run — references an undeclared libref.
 */

/* ERROR: libref NOSUCH is not assigned */
data work.seed03_error;
    set nosuch.adsl;
run;

proc print data=work.seed03_error (obs=5);
run;
