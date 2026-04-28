/*
 * Study: Pilot01 (CDISC eSubmission-Benchmark)
 * Defect ID: SEED02
 * Expected log signature: 0 ERROR, >= 1 WARNING (multiple lengths warning)
 * Input: ADSL.xpt (SHA-256: d32e7fd617cd74ad1d3071a2f8d8c41fa68cf0636fe924addb4464ae6da5b8ca)
 * Purpose: WARNING run — SET with different variable lengths.
 */
%let _root = %sysget(_ROOT);
%let adsl = &_root/bench-program/track1-pilot01/external/eSubmission-Benchmark/05_adam/datasets/adsl.xpt;

libname adam xport "&adsl" access=readonly;

data work.a; set adam.adsl(where=(ITTFL='Y')); length x $8; x = STUDYID; keep x; run;
data work.b; set adam.adsl(where=(ITTFL='Y')); length x $20; x = STUDYID; keep x; run;

/* WARNING: Multiple lengths specified for variable x */
data work.s02warn; set work.a work.b; run;

proc print data=work.s02warn (obs=5); run;
